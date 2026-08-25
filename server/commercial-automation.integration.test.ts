import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { activities, automationTasks, companies, notifications, opportunities, prospectingResults, prospectingSearches, prospectingSources, whatsappBotConversations } from "../drizzle/schema";
import { createLead, ensureDefaultSources, executeAutomationTask, getCommercialAlerts, getDb, getLeadDetail, importProspectingResults, scanAutomationAttention } from "./db";

const ownerId = 1;

async function removeOpportunity(ownerId: number, opportunityId: number | null, companyId: number | null) {
  const db = await getDb();
  if (!db) return;
  if (opportunityId) {
    await db.delete(activities).where(and(eq(activities.ownerId, ownerId), eq(activities.opportunityId, opportunityId)));
    await db.delete(notifications).where(and(eq(notifications.ownerId, ownerId), eq(notifications.opportunityId, opportunityId)));
    await db.delete(whatsappBotConversations).where(and(eq(whatsappBotConversations.ownerId, ownerId), eq(whatsappBotConversations.opportunityId, opportunityId)));
    await db.delete(automationTasks).where(and(eq(automationTasks.ownerId, ownerId), eq(automationTasks.opportunityId, opportunityId)));
    await db.delete(opportunities).where(and(eq(opportunities.ownerId, ownerId), eq(opportunities.id, opportunityId)));
  }
  if (companyId) await db.delete(companies).where(and(eq(companies.ownerId, ownerId), eq(companies.id, companyId)));
}

describe("integração de automação comercial", () => {
  it("automatiza criação manual e importação com tarefa, rascunho, auditoria, alerta e avanço de etapa", async () => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível para o teste de integração.");
    await ensureDefaultSources(ownerId);
    const source = (await db.select({ id: prospectingSources.id }).from(prospectingSources).where(and(eq(prospectingSources.ownerId, ownerId), eq(prospectingSources.key, "google_maps"))).limit(1))[0];
    if (!source) throw new Error("Fonte Google Maps indisponível para o teste.");
    const marker = `Teste integração automação ${Date.now()}`;
    let manual: { companyId: number; opportunityId: number } | null = null;
    let importedCompanyId: number | null = null;
    let importedOpportunityId: number | null = null;
    let searchId: number | null = null;
    let resultId: number | null = null;
    try {
      manual = await createLead(ownerId, { companyName: `${marker} manual`, sourceId: source.id, segment: "Barbearia", city: "Bauru", state: "SP", phone: "1430000000", whatsapp: "14999990000", instagram: "@manual", potentialValue: 1000 }, "Teste integração");
      const manualDetail = await getLeadDetail(ownerId, manual.opportunityId);
      expect(manualDetail?.nextFollowUpAt).toBeInstanceOf(Date);
      expect(manualDetail?.automationTasks).toEqual(expect.arrayContaining([expect.objectContaining({ kind: "initial_contact", status: "open", messageDraft: expect.stringContaining(`${marker} manual`) })]));
      expect(manualDetail?.activities).toEqual(expect.arrayContaining([expect.objectContaining({ interactionType: "contato_agendado", origin: "automacao" })]));
      expect(manualDetail?.whatsappBotConversation).toMatchObject({ state: "ready_initial", integrationStatus: "not_configured", messageLimit: 1, recipientPhone: "14999990000", initialMessageDraft: expect.stringContaining(`${marker} manual`) });
      expect(manualDetail?.whatsappBotConversation?.sentAt).toBeNull();

      const staleAt = new Date(Date.now() - 8 * 86_400_000);
      await db.update(opportunities).set({ createdAt: staleAt, updatedAt: staleAt, lastContactAt: staleAt }).where(eq(opportunities.id, manual.opportunityId));
      await db.update(activities).set({ occurredAt: staleAt }).where(eq(activities.opportunityId, manual.opportunityId));
      expect((await getCommercialAlerts(ownerId, { companyId: manual.companyId })).alerts).toEqual(expect.arrayContaining([expect.objectContaining({ kind: "stalled_opportunity" })]));
      await scanAutomationAttention(ownerId);
      expect(await db.select().from(notifications).where(and(eq(notifications.ownerId, ownerId), eq(notifications.opportunityId, manual.opportunityId), eq(notifications.kind, "automation_attention")))).toHaveLength(1);

      const initialTask = manualDetail?.automationTasks.find(task => task.status === "open");
      expect(initialTask).toBeDefined();
      await expect(executeAutomationTask(ownerId, initialTask!.id, { outcome: "Contato de teste realizado antes do prazo." }, "Teste integração")).resolves.toMatchObject({ executed: true, nextStage: "contato_inicial" });
      const advancedDetail = await getLeadDetail(ownerId, manual.opportunityId);
      expect(advancedDetail?.stage).toBe("contato_inicial");
      expect(advancedDetail?.nextFollowUpAt).toBeInstanceOf(Date);
      expect(advancedDetail?.automationTasks).toEqual(expect.arrayContaining([expect.objectContaining({ id: initialTask!.id, status: "completed" }), expect.objectContaining({ kind: "stage_follow_up", status: "open" })]));
      expect(advancedDetail?.activities).toEqual(expect.arrayContaining([expect.objectContaining({ interactionType: "contato_concluido", origin: "manual", outcome: "Contato de teste realizado antes do prazo." }), expect.objectContaining({ interactionType: "mudanca_etapa", origin: "automacao" })]));
      await expect(executeAutomationTask(ownerId, initialTask!.id, {}, "Teste integração")).resolves.toMatchObject({ executed: false, status: "completed" });

      const search = await db.insert(prospectingSearches).values({ ownerId, segment: "Barbearia", city: "Bauru", state: "SP", sourceKeys: JSON.stringify(["google_maps"]), prioritizeWithoutWebsite: true, requestedResults: 25, totalFound: 1, withoutWebsiteCount: 1, withWhatsappCount: 1, withInstagramCount: 1, isDemo: true });
      searchId = Number(search[0].insertId);
      const result = await db.insert(prospectingResults).values({ searchId, name: `${marker} importada`, segment: "Barbearia", city: "Bauru", state: "SP", phone: "1430000001", whatsapp: "14999990001", instagram: "@importada", sourceKey: "google_maps", sourceLabel: "Google Maps", provider: "demo", opportunity: "alta", notes: "Teste de integração" });
      resultId = Number(result[0].insertId);
      await importProspectingResults(ownerId, [resultId], "Teste integração");
      const imported = (await db.select({ companyId: prospectingResults.importedCompanyId }).from(prospectingResults).where(eq(prospectingResults.id, resultId)).limit(1))[0];
      importedCompanyId = imported?.companyId ?? null;
      const importedOpportunity = importedCompanyId ? (await db.select({ id: opportunities.id }).from(opportunities).where(and(eq(opportunities.ownerId, ownerId), eq(opportunities.companyId, importedCompanyId))).limit(1))[0] : null;
      importedOpportunityId = importedOpportunity?.id ?? null;
      const importedDetail = importedOpportunityId ? await getLeadDetail(ownerId, importedOpportunityId) : null;
      expect(importedDetail?.nextFollowUpAt).toBeInstanceOf(Date);
      expect(importedDetail?.automationTasks).toEqual(expect.arrayContaining([expect.objectContaining({ kind: "initial_contact", status: "open", messageDraft: expect.stringContaining(`${marker} importada`) })]));
      expect(importedDetail?.activities).toEqual(expect.arrayContaining([expect.objectContaining({ interactionType: "empresa_importada", origin: "automacao" }), expect.objectContaining({ interactionType: "contato_agendado", origin: "automacao" })]));
      expect(importedDetail?.whatsappBotConversation).toMatchObject({ state: "ready_initial", integrationStatus: "not_configured", messageLimit: 1, recipientPhone: "14999990001", initialMessageDraft: expect.stringContaining(`${marker} importada`) });
    } finally {
      await removeOpportunity(ownerId, manual?.opportunityId ?? null, manual?.companyId ?? null);
      await removeOpportunity(ownerId, importedOpportunityId, importedCompanyId);
      if (resultId) await db.delete(prospectingResults).where(eq(prospectingResults.id, resultId));
      if (searchId) await db.delete(prospectingSearches).where(eq(prospectingSearches.id, searchId));
    }
  }, 30000);
});
