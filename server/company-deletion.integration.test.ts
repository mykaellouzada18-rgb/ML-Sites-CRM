import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { activities, automationTasks, companies, contacts, notifications, opportunities, prospectingSources, whatsappBotConversations } from "../drizzle/schema";
import { createLead, deleteCompany, ensureDefaultSources, getDb } from "./db";

const ownerId = 1;

describe("exclusão definitiva de empresa", () => {
  it("remove em cascata contatos, oportunidade, pipeline, atividades, tarefas, alertas e conversa relacionada", async () => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível para o teste de integração.");
    await ensureDefaultSources(ownerId);
    const source = (await db.select({ id: prospectingSources.id }).from(prospectingSources).where(and(eq(prospectingSources.ownerId, ownerId), eq(prospectingSources.key, "google_maps"))).limit(1))[0];
    if (!source) throw new Error("Fonte Google Maps indisponível para o teste.");
    const marker = `Teste exclusão empresa ${Date.now()}`;
    let companyId: number | null = null;
    let opportunityId: number | null = null;
    try {
      const created = await createLead(ownerId, { companyName: marker, sourceId: source.id, city: "Bauru", state: "SP", phone: "1430000002", whatsapp: "14999990002" }, "Teste integração");
      companyId = created.companyId;
      opportunityId = created.opportunityId;
      await db.insert(contacts).values({ companyId, name: "Contato de teste", phone: "14999990002", isPrimary: true });
      expect((await db.select().from(automationTasks).where(eq(automationTasks.opportunityId, opportunityId))).length).toBeGreaterThan(0);
      expect((await db.select().from(whatsappBotConversations).where(eq(whatsappBotConversations.opportunityId, opportunityId))).length).toBe(1);

      await deleteCompany(ownerId, companyId);

      await expect(db.select().from(companies).where(eq(companies.id, companyId))).resolves.toHaveLength(0);
      await expect(db.select().from(contacts).where(eq(contacts.companyId, companyId))).resolves.toHaveLength(0);
      await expect(db.select().from(opportunities).where(eq(opportunities.id, opportunityId))).resolves.toHaveLength(0);
      await expect(db.select().from(activities).where(eq(activities.opportunityId, opportunityId))).resolves.toHaveLength(0);
      await expect(db.select().from(automationTasks).where(eq(automationTasks.opportunityId, opportunityId))).resolves.toHaveLength(0);
      await expect(db.select().from(whatsappBotConversations).where(eq(whatsappBotConversations.opportunityId, opportunityId))).resolves.toHaveLength(0);
      await expect(db.select().from(notifications).where(eq(notifications.opportunityId, opportunityId))).resolves.toHaveLength(0);
      companyId = null;
      opportunityId = null;
    } finally {
      if (opportunityId) {
        await db.delete(activities).where(eq(activities.opportunityId, opportunityId));
        await db.delete(notifications).where(eq(notifications.opportunityId, opportunityId));
        await db.delete(whatsappBotConversations).where(eq(whatsappBotConversations.opportunityId, opportunityId));
        await db.delete(automationTasks).where(eq(automationTasks.opportunityId, opportunityId));
        await db.delete(opportunities).where(eq(opportunities.id, opportunityId));
      }
      if (companyId) await db.delete(companies).where(eq(companies.id, companyId));
    }
  }, 30000);
});
