import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { activities, automationTasks, companies, contacts, notifications, opportunities, prospectingSources, whatsappBotConversations } from "../drizzle/schema";
import { createLead, deleteCompanies, deleteCompany, ensureDefaultSources, getDb } from "./db";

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
      const taskResult = await db.insert(automationTasks).values({ ownerId, companyId, opportunityId, kind: "initial_contact", status: "open", title: "Registro legado", dueAt: new Date(), messageDraft: "Rascunho legado", automationReason: "Cobertura de exclusão em cascata" });
      await db.insert(whatsappBotConversations).values({ ownerId, companyId, opportunityId, automationTaskId: Number(taskResult[0].insertId), state: "ready_initial", integrationStatus: "not_configured", messageLimit: 1, recipientPhone: "14999990002", initialMessageDraft: "Mensagem legada" });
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

  it("remove em massa somente as empresas selecionadas e ignora identificadores repetidos", async () => {
    const db = await getDb();
    if (!db) throw new Error("Banco indisponível para o teste de integração.");
    await ensureDefaultSources(ownerId);
    const source = (await db.select({ id: prospectingSources.id }).from(prospectingSources).where(and(eq(prospectingSources.ownerId, ownerId), eq(prospectingSources.key, "google_maps"))).limit(1))[0];
    if (!source) throw new Error("Fonte Google Maps indisponível para o teste.");
    const marker = `Teste exclusão em massa ${Date.now()}`;
    const ids: number[] = [];
    try {
      for (const suffix of ["A", "B"]) ids.push((await createLead(ownerId, { companyName: `${marker} ${suffix}`, sourceId: source.id, city: "Bauru", state: "SP" }, "Teste integração")).companyId);
      await expect(deleteCompanies(ownerId, [ids[0]!, ids[1]!, ids[0]!])).resolves.toEqual({ deleted: 2 });
      await expect(db.select().from(companies).where(and(eq(companies.ownerId, ownerId), eq(companies.name, `${marker} A`)))).resolves.toHaveLength(0);
      await expect(db.select().from(companies).where(and(eq(companies.ownerId, ownerId), eq(companies.name, `${marker} B`)))).resolves.toHaveLength(0);
      ids.splice(0, ids.length);
    } finally {
      for (const companyId of ids) await db.delete(companies).where(eq(companies.id, companyId));
    }
  }, 30000);
});
