import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { activities, automationTasks, companies, notifications, opportunities, prospectingResults, prospectingSearches, prospectingSources, whatsappBotConversations } from "../drizzle/schema";
import { createActivity, createLead, ensureDefaultSources, getDashboard, getDb, getLeadDetail, importProspectingResults, moveOpportunity } from "./db";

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

describe("integração da operação comercial manual", () => {
  it("cria e importa oportunidades sem tarefas, bot ou atividades automáticas", async () => {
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
      expect(manualDetail?.nextFollowUpAt).toBeNull();
      expect(manualDetail?.automationTasks).toHaveLength(0);
      expect(manualDetail?.whatsappBotConversation).toBeNull();
      expect(manualDetail?.activities).toHaveLength(0);
      await createActivity(ownerId, { opportunityId: manual.opportunityId, companyId: manual.companyId, type: "whatsapp", channel: "whatsapp", interactionType: "mensagem", note: "Mensagem de apresentação enviada." }, "Teste integração");
      await moveOpportunity(ownerId, manual.opportunityId, "contato_inicial", "Teste integração");
      const moved = await getLeadDetail(ownerId, manual.opportunityId);
      expect(moved?.stage).toBe("contato_inicial");
      expect(moved?.activities).toEqual(expect.arrayContaining([expect.objectContaining({ interactionType: "mensagem", origin: "manual" }), expect.objectContaining({ interactionType: "mudanca_etapa", origin: "manual" })]));
      expect(moved?.automationTasks).toHaveLength(0);
      const dashboard = await getDashboard(ownerId);
      expect(dashboard?.summary.companyCount).toBeGreaterThan(0);
      expect(dashboard?.summary.stages).toEqual(expect.arrayContaining([expect.objectContaining({ stage: "conversa_iniciada", count: expect.any(Number) })]));
      expect(dashboard?.recentActivities).toEqual(expect.arrayContaining([expect.objectContaining({ note: "Mensagem de apresentação enviada.", channel: "whatsapp" })]));
      expect(dashboard?.attentionCompanies).toEqual(expect.arrayContaining([expect.objectContaining({ companyName: `${marker} manual` })]));
      expect(dashboard).not.toHaveProperty("automationAlerts");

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
      expect(importedDetail?.nextFollowUpAt).toBeNull();
      expect(importedDetail?.automationTasks).toHaveLength(0);
      expect(importedDetail?.activities).toHaveLength(0);
      expect(importedDetail?.whatsappBotConversation).toBeNull();
    } finally {
      await removeOpportunity(ownerId, manual?.opportunityId ?? null, manual?.companyId ?? null);
      await removeOpportunity(ownerId, importedOpportunityId, importedCompanyId);
      if (resultId) await db.delete(prospectingResults).where(eq(prospectingResults.id, resultId));
      if (searchId) await db.delete(prospectingSearches).where(eq(prospectingSearches.id, searchId));
    }
  }, 30000);
});
