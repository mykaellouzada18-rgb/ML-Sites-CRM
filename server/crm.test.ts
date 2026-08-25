import { describe, expect, it } from "vitest";
import { PIPELINE_STAGES, STAGE_META, openPipelineStages } from "../shared/crm";
import { calculateOpportunityQualification, decideProspectingImport, findImportedCompanyDuplicate, mapProspectingResultForCompany, removalGuard, stageChangeActivityNote, stageNotificationTitle } from "../shared/crm-rules";
import { buildAutomationAlerts, buildFollowUpNotifications, calculateCommercialMetrics, calculatePipelineSummary } from "../shared/crm-metrics";
import { automatedFollowUpForStage, automatedStageForInteraction, buildCommercialMessageSuggestion } from "../shared/commercial-automation";
import { futureBotOutcome, initialWhatsAppBotState, WHATSAPP_BOT_POLICY } from "../shared/whatsapp-bot";

describe("domínio do pipeline comercial", () => {
  it("mantém todas as etapas com metadados de interface", () => {
    expect(PIPELINE_STAGES).toHaveLength(9);
    expect(PIPELINE_STAGES.every(stage => Boolean(STAGE_META[stage]?.label))).toBe(true);
  });

  it("não trata negócios ganhos ou perdidos como oportunidades abertas", () => {
    expect(openPipelineStages).not.toContain("ganho");
    expect(openPipelineStages).not.toContain("perdido");
    expect(openPipelineStages).toHaveLength(7);
  });

  it("protege empresas e fontes quando ainda existem vínculos comerciais", () => {
    expect(removalGuard("empresa", 0)).toEqual({ allowed: true });
    expect(removalGuard("fonte", 0)).toEqual({ allowed: true });
    expect(removalGuard("empresa", 2)).toMatchObject({ allowed: false, message: expect.stringContaining("oportunidades") });
    expect(removalGuard("fonte", 1)).toMatchObject({ allowed: false, message: expect.stringContaining("empresas") });
  });

  it("identifica as transições do pipeline que devem gerar avisos internos", () => {
    expect(stageNotificationTitle("qualificado")).toBe("Lead qualificado");
    expect(stageNotificationTitle("proposta_enviada")).toBe("Proposta enviada");
    expect(stageNotificationTitle("ganho")).toBe("Lead ganho");
    expect(stageNotificationTitle("novo")).toBeNull();
    expect(stageChangeActivityNote("novo", "contato_inicial")).toBe("Mudança de etapa: Novo → Contato inicial");
  });

  it("calcula valores, conversão e composição do pipeline com consistência", () => {
    const metrics = calculateCommercialMetrics([
      { stage: "novo", potentialValue: "2000.00" },
      { stage: "negociacao", potentialValue: "5000.00" },
      { stage: "ganho", potentialValue: "8000.00", closedValue: "7200.00" },
      { stage: "perdido", potentialValue: "3000.00" },
    ]);
    expect(metrics.totalPotential).toBe(7000);
    expect(metrics.totalSold).toBe(7200);
    expect(metrics.conversionRate).toBe(25);
    expect(metrics.openDeals).toBe(2);
    expect(metrics.stageSummary.find(item => item.stage === "negociacao")).toMatchObject({ count: 1, value: 5000 });
  });

  it("resume o Pipeline com os estágios e valores comerciais exibidos no Kanban", () => {
    const summary = calculatePipelineSummary([
      { stage: "novo", potentialValue: "1000" }, { stage: "interessado", potentialValue: "2500" }, { stage: "negociacao", potentialValue: "4000" },
      { stage: "proposta_enviada", potentialValue: "6000" }, { stage: "ganho", potentialValue: "8000", closedValue: "7500" }, { stage: "perdido", potentialValue: "3000" },
    ]);
    expect(summary).toMatchObject({ totalOpportunities: 6, newLeads: 1, interested: 1, negotiation: 1, proposals: 1, closed: 1, lost: 1, totalInNegotiation: 4000, totalClosed: 7500 });
  });

  it("cria avisos para acompanhamentos próximos ou atrasados sem duplicar no mesmo dia", () => {
    const now = new Date("2026-08-25T12:00:00.000Z");
    const result = buildFollowUpNotifications([
      { id: 1, nextFollowUpAt: new Date("2026-08-25T10:00:00.000Z") },
      { id: 2, nextFollowUpAt: new Date("2026-08-26T09:00:00.000Z") },
      { id: 3, nextFollowUpAt: null },
    ], new Set(["2-follow_up_due"]), now);
    expect(result).toEqual([{ opportunityId: 1, kind: "follow_up_overdue" }]);
  });

  it("deriva alertas comerciais sem duplicar condições persistentes", () => {
    const now = new Date("2026-08-25T12:00:00.000Z");
    const alerts = buildAutomationAlerts([
      { id: 1, companyId: 1, companyName: "Contato atrasado", stage: "novo", nextFollowUpAt: new Date("2026-08-24T10:00:00.000Z"), qualification: "media", hasInteraction: true, lastMovementAt: new Date("2026-08-24T10:00:00.000Z") },
      { id: 2, companyId: 2, companyName: "Contato de hoje", stage: "novo", nextFollowUpAt: new Date("2026-08-25T16:00:00.000Z"), qualification: "media", hasInteraction: true, lastMovementAt: new Date("2026-08-24T10:00:00.000Z") },
      { id: 3, companyId: 3, companyName: "Alta sem contato", stage: "interessado", nextFollowUpAt: null, qualification: "alta", hasInteraction: false, lastMovementAt: new Date("2026-08-17T10:00:00.000Z") },
      { id: 4, companyId: 4, companyName: "Alta com interação sem próxima ação", stage: "interessado", nextFollowUpAt: null, qualification: "prioridade_maxima", hasInteraction: true, lastMovementAt: new Date("2026-08-24T10:00:00.000Z") },
    ], now);
    expect(alerts.filter(alert => alert.kind === "follow_up_overdue")).toHaveLength(1);
    expect(alerts.filter(alert => alert.kind === "follow_up_today")).toHaveLength(1);
    expect(alerts.filter(alert => alert.kind === "high_opportunity_no_contact")).toEqual(expect.arrayContaining([
      expect.objectContaining({ priority: "alta", companyName: "Alta sem contato" }),
      expect.objectContaining({ priority: "alta", companyName: "Alta com interação sem próxima ação" }),
    ]));
    expect(alerts.find(alert => alert.companyName === "Alta com interação sem próxima ação" && alert.kind === "no_next_contact")).toBeUndefined();
    expect(alerts.find(alert => alert.kind === "stalled_opportunity")).toMatchObject({ daysWithoutMovement: 8 });
    expect(new Set(alerts.map(alert => alert.key)).size).toBe(alerts.length);
    expect(buildAutomationAlerts([{ id: 4, companyId: 4, companyName: "Alta com interação sem próxima ação", stage: "interessado", nextFollowUpAt: null, qualification: "prioridade_maxima", hasInteraction: true, lastMovementAt: new Date("2026-08-24T10:00:00.000Z") }], now)).toEqual(
      buildAutomationAlerts([{ id: 4, companyId: 4, companyName: "Alta com interação sem próxima ação", stage: "interessado", nextFollowUpAt: null, qualification: "prioridade_maxima", hasInteraction: true, lastMovementAt: new Date("2026-08-24T10:00:00.000Z") }], now),
    );
  });

  it("cria tarefa de contato e sugestão de mensagem interna a partir dos dados comerciais reais", () => {
    const task = automatedFollowUpForStage("novo", new Date("2026-08-25T12:00:00.000Z"));
    const message = buildCommercialMessageSuggestion({ companyName: "Barbearia Central", segment: "Barbearia", city: "Bauru", state: "SP", website: null, instagram: "@barbeariacentral", whatsapp: "14999990000", qualification: "alta" });
    expect(task).toMatchObject({ taskKind: "initial_contact", title: "Realizar primeiro contato", dueAt: new Date("2026-08-26T10:00:00.000Z") });
    expect(message).toContain("Barbearia Central");
    expect(message).toContain("Barbearia em Bauru/SP");
    expect(message).toContain("fortalecer a presença digital");
    expect(message).not.toContain("enviada");
  });

  it("avança a etapa somente após interações comerciais compatíveis", () => {
    expect(automatedStageForInteraction("novo", "primeiro_contato")).toBe("contato_inicial");
    expect(automatedStageForInteraction("contato_inicial", "resposta")).toBe("interessado");
    expect(automatedStageForInteraction("interessado", "reuniao")).toBe("qualificado");
    expect(automatedStageForInteraction("qualificado", "proposta")).toBe("proposta_enviada");
    expect(automatedStageForInteraction("novo", "observacao")).toBeNull();
  });

  it("limita o futuro bot de WhatsApp à primeira mensagem e encaminha apenas os estados comerciais permitidos", () => {
    expect(initialWhatsAppBotState("(14) 99999-0000")).toBe("ready_initial");
    expect(initialWhatsAppBotState(null)).toBe("blocked_no_number");
    expect(futureBotOutcome("interest")).toEqual({ state: "human_handoff", stage: "interessado", transfersToHuman: true, closesConversation: true });
    expect(futureBotOutcome("decline")).toEqual({ state: "declined", stage: "perdido", transfersToHuman: false, closesConversation: true });
    expect(futureBotOutcome("no_response")).toEqual({ state: "awaiting_response", stage: "aguardando_resposta", transfersToHuman: false, closesConversation: false });
    expect(WHATSAPP_BOT_POLICY).toContain("somente a primeira mensagem");
    expect(WHATSAPP_BOT_POLICY).toContain("não negociará");
  });

  it("deduplica importações Google por Place ID, telefone normalizado ou nome normalizado", () => {
    const existing = [{ id: 1, name: "Salão São José", phone: "+55 (17) 99999-0000", googlePlaceId: "ChIJ-place" }];
    expect(findImportedCompanyDuplicate({ name: "Outro salão", providerPlaceId: "ChIJ-place" }, existing)?.id).toBe(1);
    expect(findImportedCompanyDuplicate({ name: "Outro salão", phone: "17 99999-0000" }, existing)?.id).toBe(1);
    expect(findImportedCompanyDuplicate({ name: "Salao Sao Jose" }, existing)?.id).toBe(1);
  });

  it("preserva endereço e identificador Google Places quando o resultado real é importado", () => {
    expect(mapProspectingResultForCompany({ provider: "google_places", providerPlaceId: "ChIJ-real", address: "Rua Exemplo, 123" })).toEqual({
      address: "Rua Exemplo, 123",
      googlePlaceId: "ChIJ-real",
      notes: "Importado da Central de Prospecção via Google Maps.",
    });
  });

  it("decide a importação Google completa, incluindo criação e bloqueio de reimportação", () => {
    const realResult = { name: "Empresa Google", phone: "(17) 99999-0000", provider: "google_places", providerPlaceId: "ChIJ-real", address: "Rua Exemplo, 123", importedCompanyId: null };
    expect(decideProspectingImport(realResult, [])).toMatchObject({ action: "create", metadata: { googlePlaceId: "ChIJ-real", address: "Rua Exemplo, 123" } });
    expect(decideProspectingImport({ ...realResult, importedCompanyId: 99 }, [])).toEqual({ action: "skip", reason: "already_imported", companyId: 99 });
    expect(decideProspectingImport(realResult, [{ id: 7, name: "Outra", googlePlaceId: "ChIJ-real" }])).toEqual({ action: "skip", reason: "duplicate", companyId: 7 });
  });

  it("prioriza uma oportunidade comercial com base em sinais observáveis, sem inferir interesse", () => {
    const qualification = calculateOpportunityQualification({
      name: "Clínica Agenda", segment: "Clínica odontológica", city: "São Paulo", state: "SP", phone: "(11) 3000-0000", sourceName: "Google Maps",
      whatsapp: "(11) 99999-0000", instagram: "@clinicaagenda", website: null, needsScheduling: false,
    });
    expect(qualification).toMatchObject({ score: 90, classification: "prioridade_maxima" });
    expect(qualification.factors.map(factor => factor.key)).toEqual(["without_website", "has_whatsapp", "has_instagram", "without_scheduling", "scheduling_segment", "commercial_data_complete"]);
    expect(qualification.pendingFields).toEqual([]);
  });

  it("expõe pendências quando faltam dados relevantes e classifica a oportunidade como baixa", () => {
    const qualification = calculateOpportunityQualification({ name: "Empresa inicial", segment: "Serviços", needsScheduling: null });
    expect(qualification).toMatchObject({ score: 30, classification: "media" });
    expect(qualification.pendingFields).toEqual(expect.arrayContaining(["WhatsApp", "Instagram", "Sistema de agendamento", "Telefone", "Cidade", "UF", "Fonte da prospecção"]));
  });

  it("recalcula a pontuação quando informações relevantes da empresa são alteradas", () => {
    const withoutWebsite = calculateOpportunityQualification({ name: "Salão Centro", segment: "Salão de beleza", city: "Bauru", state: "SP", phone: "1430000000", sourceName: "Google Maps", website: null });
    const withWebsite = calculateOpportunityQualification({ name: "Salão Centro", segment: "Salão de beleza", city: "Bauru", state: "SP", phone: "1430000000", sourceName: "Google Maps", website: "https://salao.example" });
    expect(withoutWebsite.score - withWebsite.score).toBe(30);
    expect(withoutWebsite.factors.some(factor => factor.key === "without_website")).toBe(true);
    expect(withWebsite.factors.some(factor => factor.key === "without_website")).toBe(false);
  });
});
