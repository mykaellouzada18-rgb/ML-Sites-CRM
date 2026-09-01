import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const db = vi.hoisted(() => ({
  createLead: vi.fn(async () => ({ companyId: 10, opportunityId: 20 })),
  listLeads: vi.fn(async () => []),
  getPipeline: vi.fn(async () => ({ leads: [], summary: { totalOpportunities: 0 } })),
  listAutomationTasks: vi.fn(async () => []),
  updateAutomationTask: vi.fn(async () => undefined),
  executeAutomationTask: vi.fn(async () => ({ executed: true, status: "completed", nextStage: "contato_inicial", nextTaskId: 9 })),
  updateLead: vi.fn(async () => undefined),
  moveOpportunity: vi.fn(async () => undefined),
  createActivity: vi.fn(async () => undefined),
  listActivities: vi.fn(async () => []),
  getActivityOverview: vi.fn(async () => ({ items: [], agenda: [], summary: { interactions: 0, activeOpportunities: 0, overdue: 0, today: 0 } })),
  completeFollowUp: vi.fn(async () => undefined),
  runProspectingSearch: vi.fn(async () => ({ id: 81, results: [] })),
  importProspectingResults: vi.fn(async () => ({ imported: 2, skipped: 1 })),
  deleteCompanies: vi.fn(async () => ({ deleted: 2 })),
}));

vi.mock("./db", () => db);

import { crmRouter } from "./routers/crm";

function createContext(): TrpcContext {
  return {
    user: { id: 7, openId: "crm-test", name: "CRM Test", email: null, loginMethod: "manus", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    req: { headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("fluxos comerciais do roteador CRM", () => {
  it("encaminha o ciclo principal da oportunidade para a camada persistente", async () => {
    const caller = crmRouter.createCaller(createContext());

    await expect(caller.leads.create({ companyName: "Empresa de Teste", sourceId: 4, potentialValue: 4500, whatsapp: "11999999999", instagram: "@empresa_teste", website: "empresa.teste", googleMapsUrl: "https://maps.example/empresa", linkedinUrl: "https://linkedin.com/company/empresa" })).resolves.toEqual({ companyId: 10, opportunityId: 20 });
    await expect(caller.leads.update({ id: 20, stage: "qualificado", proposalValue: 4000, nextFollowUpAt: new Date("2026-08-26"), nextFollowUpNote: "Retomar proposta com o decisor" })).resolves.toEqual({ success: true });
    await expect(caller.pipeline.move({ id: 20, stage: "proposta_enviada" })).resolves.toEqual({ success: true });
    await expect(caller.activities.create({ opportunityId: 20, companyId: 10, type: "ligacao", channel: "telefone", interactionType: "proposta", note: "Proposta explicada ao decisor", outcome: "Retorno amanhã" })).resolves.toEqual({ success: true });

    expect(db.createLead).toHaveBeenCalledWith(7, expect.objectContaining({ companyName: "Empresa de Teste", sourceId: 4, potentialValue: 4500, whatsapp: "11999999999", instagram: "@empresa_teste", website: "empresa.teste" }), "CRM Test");
    expect(db.updateLead).toHaveBeenCalledWith(7, 20, expect.objectContaining({ stage: "qualificado", proposalValue: 4000, nextFollowUpNote: "Retomar proposta com o decisor" }), "CRM Test");
    expect(db.moveOpportunity).toHaveBeenCalledWith(7, 20, "proposta_enviada", "CRM Test");
    expect(db.createActivity).toHaveBeenCalledWith(7, expect.objectContaining({ opportunityId: 20, companyId: 10, type: "ligacao", channel: "telefone", interactionType: "proposta", responsibleName: "CRM Test" }));
  });

  it("rejeita uma data de próximo contato fora da faixa comercial antes de persistir", async () => {
    const caller = crmRouter.createCaller(createContext());
    const callsBefore = db.updateLead.mock.calls.length;
    await expect(caller.leads.update({ id: 20, nextFollowUpAt: new Date("0001-01-01T12:00:00") })).rejects.toThrow("Informe uma data de próximo contato válida.");
    expect(db.updateLead.mock.calls).toHaveLength(callsBefore);
  });

  it("encaminha pesquisa real de até 60 empresas sem website e a importação selecionada para a camada persistente", async () => {
    const caller = crmRouter.createCaller(createContext());
    await expect(caller.prospecting.search({ segment: "Barbearia", city: "São José do Rio Preto", state: "SP", sourceKeys: ["google_maps", "instagram"], prioritizeWithoutWebsite: true, requestedResults: 60 })).resolves.toEqual({ id: 81, results: [] });
    await expect(caller.prospecting.import({ resultIds: [901, 902, 903] })).resolves.toEqual({ imported: 2, skipped: 1 });
    expect(db.runProspectingSearch).toHaveBeenCalledWith(7, expect.objectContaining({ segment: "Barbearia", city: "São José do Rio Preto", sourceKeys: ["google_maps", "instagram"], requestedResults: 60 }));
    expect(db.importProspectingResults).toHaveBeenCalledWith(7, [901, 902, 903], "CRM Test");
  });

  it("aceita uma pesquisa internacional com somente segmento e cidade", async () => {
    const caller = crmRouter.createCaller(createContext());
    await expect(caller.prospecting.search({ segment: "Barbearia", city: "Londres" })).resolves.toEqual({ id: 81, results: [] });
    expect(db.runProspectingSearch).toHaveBeenLastCalledWith(7, expect.objectContaining({ segment: "Barbearia", city: "Londres", requestedResults: 60 }));
  });

  it("encaminha o filtro compacto e a exclusão em massa da aba Empresas", async () => {
    const caller = crmRouter.createCaller(createContext());
    await expect(caller.leads.list({ companyStage: "conversa_iniciada", sortBy: "score_desc" })).resolves.toEqual([]);
    await expect(caller.companies.deleteMany({ ids: [10, 11] })).resolves.toEqual({ deleted: 2 });
    expect(db.listLeads).toHaveBeenLastCalledWith(7, { companyStage: "conversa_iniciada", sortBy: "score_desc" });
    expect(db.deleteCompanies).toHaveBeenCalledWith(7, [10, 11]);
  });

  it("encaminha filtros e ordenação de qualificação para a consulta protegida de oportunidades", async () => {
    const caller = crmRouter.createCaller(createContext());
    await expect(caller.leads.list({ qualification: "alta", sortBy: "score_desc", query: "clínica" })).resolves.toEqual([]);
    expect(db.listLeads).toHaveBeenCalledWith(7, { qualification: "alta", sortBy: "score_desc", query: "clínica" });
  });

  it("mantém tarefas automáticas protegidas e editáveis sem disparar mensagens", async () => {
    const caller = crmRouter.createCaller(createContext());
    await expect(caller.automation.tasks({ opportunityId: 20 })).resolves.toEqual([]);
    await expect(caller.automation.updateTask({ id: 5, messageDraft: "Mensagem revisada para aprovação manual.", status: "completed" })).resolves.toEqual({ success: true });
    expect(db.listAutomationTasks).toHaveBeenCalledWith(7, 20);
    expect(db.updateAutomationTask).toHaveBeenCalledWith(7, 5, { messageDraft: "Mensagem revisada para aprovação manual.", status: "completed" });
  });

  it("executa uma tarefa de contato agendada no contrato protegido sem depender do prazo", async () => {
    const caller = crmRouter.createCaller(createContext());
    await expect(caller.automation.executeTask({ id: 5, outcome: "Contato validado antes do prazo." })).resolves.toMatchObject({ executed: true, nextStage: "contato_inicial", nextTaskId: 9 });
    expect(db.executeAutomationTask).toHaveBeenCalledWith(7, 5, { outcome: "Contato validado antes do prazo." }, "CRM Test");
  });

  it("encaminha os filtros comerciais para o Pipeline sem criar uma consulta paralela", async () => {
    const caller = crmRouter.createCaller(createContext());
    await expect(caller.pipeline.list({ stage: "interessado", sourceId: 4, city: "Bauru", segment: "clínica", qualification: "alta", minPotential: 1000, maxPotential: 5000 })).resolves.toMatchObject({ leads: [], summary: { totalOpportunities: 0 } });
    expect(db.getPipeline).toHaveBeenCalledWith(7, { stage: "interessado", sourceId: 4, city: "Bauru", segment: "clínica", qualification: "alta", minPotential: 1000, maxPotential: 5000 });
  });

  it("encaminha filtros de histórico para a consulta cronológica de atividades", async () => {
    const caller = crmRouter.createCaller(createContext());
    await expect(caller.activities.list({ query: "Studio", companyId: 10, interactionType: "primeiro_contato", channel: "instagram", responsibleName: "CRM", fromDate: new Date("2026-08-01"), toDate: new Date("2026-08-31") })).resolves.toEqual([]);
    expect(db.listActivities).toHaveBeenCalledWith(7, expect.objectContaining({ query: "Studio", companyId: 10, interactionType: "primeiro_contato", channel: "instagram", responsibleName: "CRM" }));
  });

  it("encaminha o resumo filtrado e a conclusão de contato para a camada comercial", async () => {
    const caller = crmRouter.createCaller(createContext());
    await expect(caller.activities.overview({ companyId: 10, fromDate: new Date("2026-08-01") })).resolves.toMatchObject({ summary: { interactions: 0 } });
    await expect(caller.activities.completeFollowUp({ opportunityId: 20, outcome: "Conversa concluída", nextFollowUpAt: new Date("2026-08-30"), nextFollowUpNote: "Retomar proposta" })).resolves.toEqual({ success: true });
    expect(db.getActivityOverview).toHaveBeenCalledWith(7, expect.objectContaining({ companyId: 10 }));
    expect(db.completeFollowUp).toHaveBeenCalledWith(7, 20, expect.objectContaining({ outcome: "Conversa concluída", nextFollowUpNote: "Retomar proposta" }), "CRM Test");
  });
});
