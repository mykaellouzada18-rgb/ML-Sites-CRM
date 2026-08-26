import { parse as parseCookie } from "cookie";
import { z } from "zod";
import { COOKIE_NAME } from "../../shared/const";
import { ACTIVITY_CHANNELS, ACTIVITY_ORIGINS, ACTIVITY_TYPES, INTERACTION_TYPES, INTEREST_LEVELS, LEAD_SORT_OPTIONS, PIPELINE_STAGES, QUALIFICATION_LEVELS } from "../../shared/crm";
import { PROSPECTING_CHANNELS } from "../../shared/prospecting";
import { COMPANY_STAGES } from "../../shared/company-stage";
import * as db from "../db";
import { createHeartbeatJob, updateHeartbeatJob } from "../_core/heartbeat";
import { protectedProcedure, router } from "../_core/trpc";

const stageSchema = z.enum(PIPELINE_STAGES);
const interestSchema = z.enum(INTEREST_LEVELS);
const qualificationSchema = z.enum(QUALIFICATION_LEVELS);
const leadSortSchema = z.enum(LEAD_SORT_OPTIONS);
const firstCommercialDate = new Date("2000-01-01T00:00:00.000Z");
const pipelineFiltersSchema = z.object({
  query: z.string().max(255).optional(), stage: stageSchema.optional(), sourceId: z.number().int().positive().optional(), city: z.string().max(120).optional(), segment: z.string().max(160).optional(),
  qualification: qualificationSchema.optional(), minPotential: z.number().min(0).optional(), maxPotential: z.number().min(0).optional(),
}).refine(input => input.minPotential === undefined || input.maxPotential === undefined || input.minPotential <= input.maxPotential, { message: "A faixa de valor é inválida.", path: ["maxPotential"] });
const nullableDate = z.coerce.date().nullable().optional();
const nullableFollowUpDate = z.coerce.date().refine(date => date >= firstCommercialDate, { message: "Informe uma data de próximo contato válida." }).nullable().optional();

function userSessionToken(header: string | undefined) {
  return parseCookie(header ?? "")[COOKIE_NAME] ?? "";
}

export const crmRouter = router({
  dashboard: protectedProcedure.query(async ({ ctx }) => {
    await db.ensurePreferences(ctx.user.id);
    await db.scanFollowUps(ctx.user.id);
    return db.getDashboard(ctx.user.id);
  }),
  leads: router({
    list: protectedProcedure.input(z.object({
      query: z.string().optional(), stage: stageSchema.optional(), companyStage: z.enum(COMPANY_STAGES).optional(), sourceId: z.number().int().positive().optional(), city: z.string().optional(), interestLevel: interestSchema.optional(),
      qualification: qualificationSchema.optional(), sortBy: leadSortSchema.optional(),
    }).optional()).query(({ ctx, input }) => db.listLeads(ctx.user.id, input)),
    get: protectedProcedure.input(z.object({ id: z.number().int().positive() })).query(({ ctx, input }) => db.getLeadDetail(ctx.user.id, input.id)),
    create: protectedProcedure.input(z.object({
      companyName: z.string().min(2).max(255), segment: z.string().max(160).optional(), city: z.string().max(120).optional(), state: z.string().length(2).optional(),
      phone: z.string().max(32).optional(), whatsapp: z.string().max(32).optional(), instagram: z.string().max(255).optional(), website: z.string().max(500).optional(), googleMapsUrl: z.string().max(500).optional(), linkedinUrl: z.string().max(500).optional(), sourceId: z.number().int().positive(), potentialValue: z.number().min(0).optional(),
      stage: stageSchema.optional(), nextFollowUpAt: nullableFollowUpDate, interestLevel: interestSchema.nullable().optional(), notes: z.string().max(5000).optional(),
    })).mutation(({ ctx, input }) => db.createLead(ctx.user.id, input, ctx.user.name)),
    update: protectedProcedure.input(z.object({
      id: z.number().int().positive(), stage: stageSchema.optional(), potentialValue: z.number().min(0).optional(), proposalValue: z.number().min(0).nullable().optional(),
      closedValue: z.number().min(0).nullable().optional(), paymentMethod: z.string().max(120).nullable().optional(), financialStatus: z.string().max(120).nullable().optional(),
      interestLevel: interestSchema.nullable().optional(), needsWebsite: z.boolean().nullable().optional(), needsScheduling: z.boolean().nullable().optional(), needsPaidMedia: z.boolean().nullable().optional(),
      budget: z.number().min(0).nullable().optional(), qualificationNotes: z.string().max(5000).nullable().optional(), lossReason: z.string().max(5000).nullable().optional(),
      nextFollowUpAt: nullableFollowUpDate, nextFollowUpNote: z.string().max(2000).nullable().optional(), lastContactAt: nullableDate,
    })).mutation(async ({ ctx, input }) => {
      const { id, ...update } = input;
      await db.updateLead(ctx.user.id, id, update, ctx.user.name);
      return { success: true };
    }),
    delete: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => { await db.deleteLead(ctx.user.id, input.id); return { success: true }; }),
  }),
  automation: router({
    tasks: protectedProcedure.input(z.object({ opportunityId: z.number().int().positive() })).query(({ ctx, input }) => db.listAutomationTasks(ctx.user.id, input.opportunityId)),
    updateTask: protectedProcedure.input(z.object({ id: z.number().int().positive(), messageDraft: z.string().min(1).max(5000).optional(), status: z.enum(["open", "completed", "dismissed"]).optional() })).mutation(async ({ ctx, input }) => {
      const { id, ...update } = input;
      await db.updateAutomationTask(ctx.user.id, id, update);
      return { success: true };
    }),
    executeTask: protectedProcedure.input(z.object({ id: z.number().int().positive(), outcome: z.string().max(2000).optional() })).mutation(({ ctx, input }) => db.executeAutomationTask(ctx.user.id, input.id, { outcome: input.outcome }, ctx.user.name)),
  }),
  pipeline: router({
    list: protectedProcedure.input(pipelineFiltersSchema.optional()).query(({ ctx, input }) => db.getPipeline(ctx.user.id, input)),
    move: protectedProcedure.input(z.object({ id: z.number().int().positive(), stage: stageSchema })).mutation(async ({ ctx, input }) => {
      await db.moveOpportunity(ctx.user.id, input.id, input.stage, ctx.user.name);
      return { success: true };
    }),
    delete: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => { await db.deleteLead(ctx.user.id, input.id); return { success: true }; }),
  }),
  companies: router({
    list: protectedProcedure.query(({ ctx }) => db.listCompanies(ctx.user.id)),
    get: protectedProcedure.input(z.object({ id: z.number().int().positive() })).query(({ ctx, input }) => db.getCompany(ctx.user.id, input.id)),
    create: protectedProcedure.input(z.object({ name: z.string().min(2).max(255), segment: z.string().max(160).optional(), city: z.string().max(120).optional(), state: z.string().length(2).optional(), sourceId: z.number().int().positive() })).mutation(({ ctx, input }) => db.createCompany(ctx.user.id, input)),
    update: protectedProcedure.input(z.object({
      id: z.number().int().positive(), name: z.string().min(2).max(255).optional(), segment: z.string().max(160).nullable().optional(), city: z.string().max(120).nullable().optional(), state: z.string().length(2).nullable().optional(),
      phone: z.string().max(32).nullable().optional(), whatsapp: z.string().max(32).nullable().optional(), instagram: z.string().max(255).nullable().optional(), website: z.string().max(500).nullable().optional(),
      googleMapsUrl: z.string().max(500).nullable().optional(), linkedinUrl: z.string().max(500).nullable().optional(), sourceId: z.number().int().positive().nullable().optional(), notes: z.string().max(5000).nullable().optional(),
    })).mutation(async ({ ctx, input }) => { const { id, ...update } = input; await db.updateCompany(ctx.user.id, id, update); return { success: true }; }),
    delete: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => { await db.deleteCompany(ctx.user.id, input.id); return { success: true }; }),
    deleteMany: protectedProcedure.input(z.object({ ids: z.array(z.number().int().positive()).min(1).max(100) })).mutation(({ ctx, input }) => db.deleteCompanies(ctx.user.id, input.ids)),
  }),
  contacts: router({
    list: protectedProcedure.input(z.object({ companyId: z.number().int().positive() })).query(({ ctx, input }) => db.listContacts(ctx.user.id, input.companyId)),
    create: protectedProcedure.input(z.object({ companyId: z.number().int().positive(), name: z.string().min(2).max(180), role: z.string().max(160).optional(), email: z.string().email().optional(), phone: z.string().max(32).optional(), whatsapp: z.string().max(32).optional(), isPrimary: z.boolean().optional() })).mutation(({ ctx, input }) => db.createContact(ctx.user.id, input)),
    update: protectedProcedure.input(z.object({ id: z.number().int().positive(), name: z.string().min(2).max(180).optional(), role: z.string().max(160).nullable().optional(), email: z.string().email().nullable().optional(), phone: z.string().max(32).nullable().optional(), whatsapp: z.string().max(32).nullable().optional(), isPrimary: z.boolean().optional() })).mutation(async ({ ctx, input }) => { const { id, ...update } = input; await db.updateContact(ctx.user.id, id, update); return { success: true }; }),
    delete: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => { await db.deleteContact(ctx.user.id, input.id); return { success: true }; }),
  }),
  sources: router({
    list: protectedProcedure.query(({ ctx }) => db.listSources(ctx.user.id)),
    create: protectedProcedure.input(z.object({ key: z.string().min(2).max(80).regex(/^[a-z0-9_]+$/), name: z.string().min(2).max(160) })).mutation(({ ctx, input }) => db.createSource(ctx.user.id, input)),
    update: protectedProcedure.input(z.object({ id: z.number().int().positive(), name: z.string().min(2).max(160).optional(), isActive: z.boolean().optional() })).mutation(async ({ ctx, input }) => { const { id, ...update } = input; await db.updateSource(ctx.user.id, id, update); return { success: true }; }),
    delete: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => { await db.deleteSource(ctx.user.id, input.id); return { success: true }; }),
  }),
  prospecting: router({
    search: protectedProcedure.input(z.object({
      segment: z.string().min(2).max(160), city: z.string().min(2).max(120), state: z.string().max(120).optional(), sourceKeys: z.array(z.enum(PROSPECTING_CHANNELS)).min(1).optional(),
      prioritizeWithoutWebsite: z.boolean().default(false), requestedResults: z.union([z.literal(25), z.literal(50), z.literal(100), z.literal(250)]).default(50),
    })).mutation(({ ctx, input }) => db.runProspectingSearch(ctx.user.id, input)),
    get: protectedProcedure.input(z.object({ id: z.number().int().positive() })).query(({ ctx, input }) => db.getProspectingSearch(ctx.user.id, input.id)),
    history: protectedProcedure.query(({ ctx }) => db.listProspectingHistory(ctx.user.id)),
    import: protectedProcedure.input(z.object({ resultIds: z.array(z.number().int().positive()).min(1) })).mutation(({ ctx, input }) => db.importProspectingResults(ctx.user.id, input.resultIds, ctx.user.name)),
  }),
  activities: router({
    list: protectedProcedure.input(z.object({
      query: z.string().max(255).optional(), companyId: z.number().int().positive().optional(), interactionType: z.enum(INTERACTION_TYPES).optional(), channel: z.enum(ACTIVITY_CHANNELS).optional(),
      fromDate: z.coerce.date().optional(), toDate: z.coerce.date().optional(), responsibleName: z.string().max(255).optional(),
    }).optional()).query(({ ctx, input }) => db.listActivities(ctx.user.id, input)),
    overview: protectedProcedure.input(z.object({
      query: z.string().max(255).optional(), companyId: z.number().int().positive().optional(), interactionType: z.enum(INTERACTION_TYPES).optional(), channel: z.enum(ACTIVITY_CHANNELS).optional(),
      fromDate: z.coerce.date().optional(), toDate: z.coerce.date().optional(), responsibleName: z.string().max(255).optional(),
    }).optional()).query(({ ctx, input }) => db.getActivityOverview(ctx.user.id, input)),
    create: protectedProcedure.input(z.object({
      opportunityId: z.number().int().positive(), companyId: z.number().int().positive(), type: z.enum(ACTIVITY_TYPES).optional(), channel: z.enum(ACTIVITY_CHANNELS), interactionType: z.enum(INTERACTION_TYPES), note: z.string().min(1).max(5000), outcome: z.string().max(255).optional(), occurredAt: z.coerce.date().optional(), origin: z.enum(ACTIVITY_ORIGINS).optional(),
    })).mutation(async ({ ctx, input }) => {
      await db.createActivity(ctx.user.id, { ...input, responsibleName: ctx.user.name });
      return { success: true };
    }),
    completeFollowUp: protectedProcedure.input(z.object({ opportunityId: z.number().int().positive(), outcome: z.string().max(255).optional(), nextFollowUpAt: nullableFollowUpDate, nextFollowUpNote: z.string().max(2000).nullable().optional() })).mutation(async ({ ctx, input }) => {
      const { opportunityId, ...completion } = input;
      await db.completeFollowUp(ctx.user.id, opportunityId, completion, ctx.user.name);
      return { success: true };
    }),
  }),
  notifications: router({
    list: protectedProcedure.query(({ ctx }) => db.listNotifications(ctx.user.id)),
    markRead: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      await db.markNotificationRead(ctx.user.id, input.id);
      return { success: true };
    }),
    refresh: protectedProcedure.mutation(({ ctx }) => db.scanFollowUps(ctx.user.id)),
  }),
  preferences: router({
    get: protectedProcedure.query(({ ctx }) => db.ensurePreferences(ctx.user.id)),
    configureReminders: protectedProcedure.input(z.object({ cron: z.string().regex(/^\S+\s+\S+\s+\S+\s+\S+\s+\S+\s+\S+$/, "Use seis campos na expressão de agendamento.") })).mutation(async ({ ctx, input }) => {
      const preference = await db.ensurePreferences(ctx.user.id);
      const sessionToken = userSessionToken(ctx.req.headers.cookie);
      const jobName = `crm-followups-${ctx.user.id}`;
      if (preference.scheduleCronTaskUid) {
        await updateHeartbeatJob(preference.scheduleCronTaskUid, { cron: input.cron, enable: true }, sessionToken);
        await db.saveReminderSchedule(ctx.user.id, input.cron, preference.scheduleCronTaskUid);
        return { taskUid: preference.scheduleCronTaskUid, updated: true };
      }
      const job = await createHeartbeatJob({
        name: jobName, cron: input.cron, path: "/api/scheduled/follow-ups", payload: {}, description: "Verifica acompanhamentos comerciais próximos ou atrasados.",
      }, sessionToken);
      await db.saveReminderSchedule(ctx.user.id, input.cron, job.taskUid);
      return { taskUid: job.taskUid, updated: false };
    }),
  }),
  demo: router({
    seed: protectedProcedure.mutation(({ ctx }) => db.seedDemoData(ctx.user.id)),
  }),
});
