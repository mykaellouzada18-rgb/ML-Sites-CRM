import { and, desc, eq, gte, inArray, like, lte, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  activities,
  automationTasks,
  companies,
  contacts,
  crmPreferences,
  InsertUser,
  notifications,
  opportunities,
  prospectingResults,
  prospectingSearches,
  prospectingSources,
  users,
  whatsappBotConversations,
} from "../drizzle/schema";
import { PIPELINE_STAGES, SOURCE_LABELS, STAGE_META, type LeadSortOption, type PipelineStage, type QualificationLevel } from "../shared/crm";
import { automatedFollowUpForStage, automatedStageForInteraction, buildCommercialMessageSuggestion, type AutomationTaskStatus } from "../shared/commercial-automation";
import { createDemoProspectingResults, PROSPECTING_CHANNEL_LABELS, type ProspectingChannel } from "../shared/prospecting";
import { calculateOpportunityQualification, decideProspectingImport, removalGuard, stageChangeActivityNote, stageNotificationTitle } from "../shared/crm-rules";
import { buildAutomationAlerts, buildFollowUpNotifications, calculateCommercialMetrics, calculatePipelineSummary } from "../shared/crm-metrics";
import { initialWhatsAppBotState, WHATSAPP_BOT_POLICY } from "../shared/whatsapp-bot";
import { toCompanyStage, type CompanyStage } from "../shared/company-stage";
import { searchGooglePlaces } from "./integrations/googlePlaces";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;
  const values: InsertUser = { openId: user.openId, lastSignedIn: user.lastSignedIn ?? new Date() };
  const updateSet: Record<string, unknown> = { lastSignedIn: values.lastSignedIn };
  (["name", "email", "loginMethod"] as const).forEach(field => {
    if (user[field] !== undefined) {
      values[field] = user[field] ?? null;
      updateSet[field] = user[field] ?? null;
    }
  });
  values.role = user.role ?? (user.openId === ENV.ownerOpenId ? "admin" : "user");
  updateSet.role = values.role;
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  return (await db.select().from(users).where(eq(users.openId, openId)).limit(1))[0];
}

const asNumber = (value: string | null | undefined) => Number(value ?? 0);
const money = (value: number | undefined | null) => value === undefined || value === null ? null : value.toFixed(2);
const defaultSources = Object.entries(SOURCE_LABELS).map(([key, name]) => ({ key, name }));

type ProspectingSearchInput = { segment: string; city: string; state?: string; sourceKeys?: ProspectingChannel[]; prioritizeWithoutWebsite?: boolean; requestedResults?: number };

const parseSourceKeys = (value: string) => {
  try { return JSON.parse(value) as ProspectingChannel[]; } catch { return []; }
};

export async function runProspectingSearch(ownerId: number, input: ProspectingSearchInput) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const sourceKeys = input.sourceKeys?.length ? input.sourceKeys : ["google_maps"] as ProspectingChannel[];
  const requestedResults = input.requestedResults ?? 50;
  const useGoogleMaps = sourceKeys.includes("google_maps");
  const nonGoogleSources = sourceKeys.filter(source => source !== "google_maps");
  const googleResults = useGoogleMaps ? await searchGooglePlaces({ ...input, requestedResults }) : [];
  const demoResults = nonGoogleSources.length ? createDemoProspectingResults(input.segment, input.city, nonGoogleSources).slice(0, Math.min(requestedResults, 4)) : [];
  const realRows = googleResults.map(result => ({
    name: result.name, segment: input.segment, address: result.address ?? null, city: result.city ?? input.city, state: result.state && result.state.length <= 2 ? result.state : null,
    phone: result.phone ?? null, whatsapp: null, instagram: null, website: result.website ?? null, googleMapsUrl: result.googleMapsUrl ?? null, linkedinUrl: null,
    sourceKey: "google_maps" as const, sourceLabel: PROSPECTING_CHANNEL_LABELS.google_maps, provider: "google_places", providerPlaceId: result.providerPlaceId,
    rating: result.rating?.toFixed(1) ?? null, reviewCount: result.reviewCount ?? null,
    opportunity: result.website ? "media" : "alta", notes: result.address ? `Endereço Google Maps: ${result.address}` : "Endereço não informado pela Google Places API.",
  }));
  const demoRows = demoResults.map(result => ({
    name: result.name, segment: input.segment, address: null, city: input.city, state: input.state ?? null, phone: result.phone, whatsapp: result.whatsapp ?? null,
    instagram: result.instagram ?? null, website: result.website ?? null, googleMapsUrl: result.googleMapsUrl ?? null, linkedinUrl: result.linkedinUrl ?? null,
    sourceKey: result.sourceKey, sourceLabel: PROSPECTING_CHANNEL_LABELS[result.sourceKey], provider: "demo", providerPlaceId: null,
    rating: null, reviewCount: null,
    opportunity: result.opportunity, notes: result.notes,
  }));
  const searchRows = [...realRows, ...demoRows].sort((left, right) => input.prioritizeWithoutWebsite ? Number(Boolean(left.website)) - Number(Boolean(right.website)) : 0);
  const searchResult = await db.insert(prospectingSearches).values({
    ownerId, segment: input.segment, city: input.city, state: input.state ?? "", sourceKeys: JSON.stringify(sourceKeys),
    prioritizeWithoutWebsite: input.prioritizeWithoutWebsite ?? false, requestedResults, totalFound: searchRows.length,
    withoutWebsiteCount: searchRows.filter(result => !result.website).length, withWhatsappCount: searchRows.filter(result => Boolean(result.whatsapp)).length,
    withInstagramCount: searchRows.filter(result => Boolean(result.instagram)).length, isDemo: !useGoogleMaps,
  });
  const searchId = Number(searchResult[0].insertId);
  if (searchRows.length) await db.insert(prospectingResults).values(searchRows.map(result => ({ searchId, ...result })));
  return getProspectingSearch(ownerId, searchId);
}

export async function getProspectingSearch(ownerId: number, searchId: number) {
  const db = await getDb();
  if (!db) return null;
  const search = (await db.select().from(prospectingSearches).where(and(eq(prospectingSearches.id, searchId), eq(prospectingSearches.ownerId, ownerId))).limit(1))[0];
  if (!search) return null;
  const results = await db.select().from(prospectingResults).where(eq(prospectingResults.searchId, searchId)).orderBy(prospectingResults.id);
  return { ...search, sourceKeys: parseSourceKeys(search.sourceKeys), results };
}

export async function listProspectingHistory(ownerId: number) {
  const db = await getDb();
  if (!db) return [];
  const searches = await db.select().from(prospectingSearches).where(eq(prospectingSearches.ownerId, ownerId)).orderBy(desc(prospectingSearches.createdAt)).limit(12);
  return searches.map(search => ({ ...search, sourceKeys: parseSourceKeys(search.sourceKeys) }));
}

export async function importProspectingResults(ownerId: number, resultIds: number[], responsibleName?: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await ensureDefaultSources(ownerId);
  const selected = await db.select({
    result: prospectingResults, searchId: prospectingSearches.id,
  }).from(prospectingResults).innerJoin(prospectingSearches, eq(prospectingResults.searchId, prospectingSearches.id))
    .where(and(eq(prospectingSearches.ownerId, ownerId), inArray(prospectingResults.id, resultIds)));
  const existingCompanies = await db.select({ id: companies.id, name: companies.name, phone: companies.phone, googlePlaceId: companies.googlePlaceId })
    .from(companies).where(eq(companies.ownerId, ownerId));
  let imported = 0; let skipped = 0;
  const importedBySearch = new Map<number, number>();
  for (const row of selected) {
    const result = row.result;
    const decision = decideProspectingImport(result, existingCompanies);
    if (decision.action === "skip" && decision.reason === "already_imported") { skipped += 1; continue; }
    const source = (await db.select({ id: prospectingSources.id }).from(prospectingSources).where(and(eq(prospectingSources.ownerId, ownerId), eq(prospectingSources.key, result.sourceKey))).limit(1))[0];
    if (decision.action === "skip") {
      await db.update(prospectingResults).set({ importedCompanyId: decision.companyId, importedAt: new Date() }).where(eq(prospectingResults.id, result.id));
      skipped += 1;
      continue;
    }
    if (!source) throw new Error("A fonte selecionada não está disponível para importação.");
    const importMetadata = decision.metadata;
    const companyInsert = await db.insert(companies).values({
      ownerId, name: result.name, segment: result.segment ?? null, address: result.address ?? null, city: result.city ?? null, state: result.state ?? null, phone: result.phone ?? null,
      whatsapp: result.whatsapp ?? null, instagram: result.instagram ?? null, website: result.website ?? null, googleMapsUrl: result.googleMapsUrl ?? null,
      googlePlaceId: importMetadata.googlePlaceId, linkedinUrl: result.linkedinUrl ?? null, sourceId: source.id,
      notes: importMetadata.notes,
    });
    const companyId = Number(companyInsert[0].insertId);
    existingCompanies.push({ id: companyId, name: result.name, phone: result.phone, googlePlaceId: importMetadata.googlePlaceId });
    const stage: PipelineStage = "novo";
    const opportunityInsert = await db.insert(opportunities).values({ ownerId, companyId, title: `Oportunidade — ${result.name}`, stage, potentialValue: "0" });
    const opportunityId = Number(opportunityInsert[0].insertId);
    await db.insert(notifications).values({ ownerId, opportunityId, kind: "opportunity_created", title: "Nova oportunidade importada", body: `${result.name}: importada pela Central de Prospecção.` });
    await createInternalActivity(ownerId, { companyId, opportunityId, interactionType: "empresa_importada", note: "Empresa importada pela Central de Prospecção.", stage, responsibleName, origin: "automacao" });
    const task = await scheduleAutomatedTask(ownerId, opportunityId, stage);
    if (task) await prepareFutureWhatsAppBot(ownerId, opportunityId, task.id);
    await db.update(prospectingResults).set({ importedCompanyId: companyId, importedAt: new Date() }).where(eq(prospectingResults.id, result.id));
    imported += 1;
    importedBySearch.set(row.searchId, (importedBySearch.get(row.searchId) ?? 0) + 1);
  }
  if (imported) {
    for (const [searchId, searchImported] of Array.from(importedBySearch.entries())) {
      await db.update(prospectingSearches).set({ importedCount: sql`${prospectingSearches.importedCount} + ${searchImported}` }).where(eq(prospectingSearches.id, searchId));
    }
  }
  return { imported, skipped };
}

export async function getDashboard(ownerId: number) {
  const db = await getDb();
  if (!db) return null;
  const [companyCount] = await db.select({ count: sql<number>`count(*)` }).from(companies).where(eq(companies.ownerId, ownerId));
  const deals = await db.select().from(opportunities).where(eq(opportunities.ownerId, ownerId));
  const now = new Date();
  const dayEnd = new Date(now);
  dayEnd.setHours(23, 59, 59, 999);
  const commercial = calculateCommercialMetrics(deals);
  const recentActivities = await db.select({
    id: activities.id, type: activities.type, note: activities.note, outcome: activities.outcome, occurredAt: activities.occurredAt,
    companyName: companies.name, opportunityTitle: opportunities.title,
  }).from(activities).innerJoin(companies, eq(activities.companyId, companies.id)).leftJoin(opportunities, eq(activities.opportunityId, opportunities.id))
    .where(eq(activities.ownerId, ownerId)).orderBy(desc(activities.occurredAt)).limit(6);
  const upcomingFollowUps = await db.select({
    id: opportunities.id, title: opportunities.title, stage: opportunities.stage, nextFollowUpAt: opportunities.nextFollowUpAt,
    companyName: companies.name, potentialValue: opportunities.potentialValue,
  }).from(opportunities).innerJoin(companies, eq(opportunities.companyId, companies.id))
    .where(and(eq(opportunities.ownerId, ownerId), inArray(opportunities.stage, ["novo", "contato_inicial", "aguardando_resposta", "interessado", "qualificado", "negociacao", "proposta_enviada"]), sql`${opportunities.nextFollowUpAt} is not null`))
    .orderBy(opportunities.nextFollowUpAt).limit(8);
  const alertOverview = await getCommercialAlerts(ownerId);
  return {
    metrics: {
      companyCount: Number(companyCount?.count ?? 0), totalPotential: commercial.totalPotential, totalSold: commercial.totalSold,
      conversionRate: commercial.conversionRate,
      openDeals: commercial.openDeals, wonDeals: commercial.wonDeals,
      overdueFollowUps: alertOverview.summary.overdue,
      dueTodayFollowUps: alertOverview.summary.today,
      unreadNotifications: alertOverview.alerts.length,
    },
    stageSummary: commercial.stageSummary, recentActivities, upcomingFollowUps, automationAlerts: alertOverview.alerts,
  };
}

export type LeadFilters = { query?: string; stage?: PipelineStage; companyStage?: CompanyStage; sourceId?: number; city?: string; segment?: string; minPotential?: number; maxPotential?: number; interestLevel?: string; qualification?: QualificationLevel; sortBy?: LeadSortOption };

export async function listLeads(ownerId: number, filters: LeadFilters = {}) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [eq(opportunities.ownerId, ownerId)];
  if (filters.query) conditions.push(or(like(companies.name, `%${filters.query}%`), like(companies.segment, `%${filters.query}%`))!);
  if (filters.stage) conditions.push(eq(opportunities.stage, filters.stage));
  if (filters.sourceId) conditions.push(eq(companies.sourceId, filters.sourceId));
  if (filters.city) conditions.push(like(companies.city, `%${filters.city}%`));
  if (filters.interestLevel) conditions.push(eq(opportunities.interestLevel, filters.interestLevel as typeof opportunities.interestLevel.enumValues[number]));
  const rows = await db.select({
    id: opportunities.id, title: opportunities.title, stage: opportunities.stage, potentialValue: opportunities.potentialValue,
    proposalValue: opportunities.proposalValue, closedValue: opportunities.closedValue, interestLevel: opportunities.interestLevel, needsScheduling: opportunities.needsScheduling,
    nextFollowUpAt: opportunities.nextFollowUpAt, lastContactAt: opportunities.lastContactAt, updatedAt: opportunities.updatedAt,
    companyId: companies.id, companyName: companies.name, segment: companies.segment, city: companies.city, state: companies.state,
    sourceId: companies.sourceId, sourceName: prospectingSources.name, phone: companies.phone, whatsapp: companies.whatsapp, instagram: companies.instagram, website: companies.website,
    googleMapsUrl: companies.googleMapsUrl, linkedinUrl: companies.linkedinUrl,
  }).from(opportunities).innerJoin(companies, eq(opportunities.companyId, companies.id)).leftJoin(prospectingSources, eq(companies.sourceId, prospectingSources.id)).where(and(...conditions)).orderBy(desc(opportunities.updatedAt));
  const qualifiedRows = rows.map(row => {
    const qualification = calculateOpportunityQualification({
      name: row.companyName, segment: row.segment, city: row.city, state: row.state, phone: row.phone, whatsapp: row.whatsapp, instagram: row.instagram,
      website: row.website, googleMapsUrl: row.googleMapsUrl, linkedinUrl: row.linkedinUrl, sourceName: row.sourceName, needsScheduling: row.needsScheduling,
    });
    return { ...row, qualification };
  });
  const filteredRows = qualifiedRows.filter(row => {
    if (filters.companyStage && toCompanyStage(row.stage) !== filters.companyStage) return false;
    if (filters.qualification && row.qualification.classification !== filters.qualification) return false;
    if (filters.segment && !row.segment?.toLocaleLowerCase("pt-BR").includes(filters.segment.toLocaleLowerCase("pt-BR"))) return false;
    const potentialValue = Number(row.potentialValue ?? 0);
    if (filters.minPotential !== undefined && potentialValue < filters.minPotential) return false;
    if (filters.maxPotential !== undefined && potentialValue > filters.maxPotential) return false;
    return true;
  });
  const sortBy = filters.sortBy ?? "most_recent";
  return filteredRows.sort((left, right) => {
    if (sortBy === "score_desc") return right.qualification.score - left.qualification.score || Number(right.updatedAt) - Number(left.updatedAt);
    if (sortBy === "score_asc") return left.qualification.score - right.qualification.score || Number(right.updatedAt) - Number(left.updatedAt);
    return Number(right.updatedAt) - Number(left.updatedAt);
  });
}

export async function getPipeline(ownerId: number, filters: LeadFilters = {}) {
  const leads = await listLeads(ownerId, { ...filters, sortBy: "most_recent" });
  return { leads, summary: calculatePipelineSummary(leads) };
}

export async function getLeadDetail(ownerId: number, opportunityId: number) {
  const db = await getDb();
  if (!db) return null;
  const lead = (await db.select({
    id: opportunities.id, title: opportunities.title, stage: opportunities.stage, potentialValue: opportunities.potentialValue,
    proposalValue: opportunities.proposalValue, closedValue: opportunities.closedValue, paymentMethod: opportunities.paymentMethod,
    financialStatus: opportunities.financialStatus, interestLevel: opportunities.interestLevel, needsWebsite: opportunities.needsWebsite,
    needsScheduling: opportunities.needsScheduling, needsPaidMedia: opportunities.needsPaidMedia, budget: opportunities.budget,
    qualificationNotes: opportunities.qualificationNotes, lossReason: opportunities.lossReason, lastContactAt: opportunities.lastContactAt,
    nextFollowUpAt: opportunities.nextFollowUpAt, nextFollowUpNote: opportunities.nextFollowUpNote, createdAt: opportunities.createdAt, updatedAt: opportunities.updatedAt,
    companyId: companies.id, companyName: companies.name, segment: companies.segment, city: companies.city, state: companies.state,
    phone: companies.phone, whatsapp: companies.whatsapp, instagram: companies.instagram, website: companies.website,
    googleMapsUrl: companies.googleMapsUrl, linkedinUrl: companies.linkedinUrl, sourceId: companies.sourceId, sourceName: prospectingSources.name, notes: companies.notes,
  }).from(opportunities).innerJoin(companies, eq(opportunities.companyId, companies.id)).leftJoin(prospectingSources, eq(companies.sourceId, prospectingSources.id))
    .where(and(eq(opportunities.ownerId, ownerId), eq(opportunities.id, opportunityId))).limit(1))[0];
  if (!lead) return null;
  const contactRows = await db.select().from(contacts).where(eq(contacts.companyId, lead.companyId)).orderBy(desc(contacts.isPrimary));
  const activityRows = await db.select().from(activities).where(and(eq(activities.ownerId, ownerId), eq(activities.opportunityId, opportunityId))).orderBy(desc(activities.occurredAt));
  const taskRows = await listAutomationTasks(ownerId, opportunityId);
  const whatsappBotConversation = (await db.select().from(whatsappBotConversations).where(and(eq(whatsappBotConversations.ownerId, ownerId), eq(whatsappBotConversations.opportunityId, opportunityId))).limit(1))[0] ?? null;
  const qualification = calculateOpportunityQualification({
    name: lead.companyName, segment: lead.segment, city: lead.city, state: lead.state, phone: lead.phone, whatsapp: lead.whatsapp, instagram: lead.instagram,
    website: lead.website, googleMapsUrl: lead.googleMapsUrl, linkedinUrl: lead.linkedinUrl, sourceName: lead.sourceName, needsScheduling: lead.needsScheduling,
  });
  return { ...lead, qualification, contacts: contactRows, activities: activityRows, automationTasks: taskRows, whatsappBotConversation };
}

export async function createLead(ownerId: number, input: {
  companyName: string; segment?: string; city?: string; state?: string; phone?: string; whatsapp?: string; instagram?: string; website?: string; googleMapsUrl?: string; linkedinUrl?: string;
  sourceId: number; potentialValue?: number; stage?: PipelineStage; nextFollowUpAt?: Date | null; interestLevel?: typeof opportunities.interestLevel.enumValues[number] | null; notes?: string;
}, responsibleName?: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await assertOwnedSource(ownerId, input.sourceId);
  const companyResult = await db.insert(companies).values({
    ownerId, name: input.companyName, segment: input.segment ?? null, city: input.city ?? null, state: input.state ?? null,
    phone: input.phone ?? null, whatsapp: input.whatsapp ?? null, instagram: input.instagram ?? null, website: input.website ?? null, googleMapsUrl: input.googleMapsUrl ?? null, linkedinUrl: input.linkedinUrl ?? null, sourceId: input.sourceId, notes: input.notes ?? null,
  });
  const companyId = Number(companyResult[0].insertId);
  const stage = input.stage ?? "novo";
  const opportunityResult = await db.insert(opportunities).values({
    ownerId, companyId, title: `Oportunidade — ${input.companyName}`, stage: input.stage ?? "novo", potentialValue: money(input.potentialValue) ?? "0",
    nextFollowUpAt: input.nextFollowUpAt ?? null, interestLevel: input.interestLevel ?? null,
  });
  const opportunityId = Number(opportunityResult[0].insertId);
  await db.insert(notifications).values({ ownerId, opportunityId, kind: "opportunity_created", title: "Nova oportunidade", body: `${input.companyName}: oportunidade adicionada ao pipeline.` });
  await createInternalActivity(ownerId, { companyId, opportunityId, interactionType: "oportunidade_criada", note: "Nova oportunidade criada no CRM.", stage, responsibleName, origin: "automacao" });
  const task = await scheduleAutomatedTask(ownerId, opportunityId, stage);
  if (task) await prepareFutureWhatsAppBot(ownerId, opportunityId, task.id);
  return { companyId, opportunityId };
}

export async function updateLead(ownerId: number, opportunityId: number, input: {
  stage?: PipelineStage; potentialValue?: number; proposalValue?: number | null; closedValue?: number | null; paymentMethod?: string | null; financialStatus?: string | null;
  interestLevel?: typeof opportunities.interestLevel.enumValues[number] | null; needsWebsite?: boolean | null; needsScheduling?: boolean | null; needsPaidMedia?: boolean | null;
  budget?: number | null; qualificationNotes?: string | null; lossReason?: string | null; nextFollowUpAt?: Date | null; nextFollowUpNote?: string | null; lastContactAt?: Date | null;
}, responsibleName?: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const hasQualificationInput = ["interestLevel", "needsWebsite", "needsScheduling", "needsPaidMedia", "budget", "qualificationNotes"].some(key => key in input);
  const hasFollowUpInput = "nextFollowUpAt" in input || "nextFollowUpNote" in input;
  const previous = input.stage || hasQualificationInput || hasFollowUpInput ? await getOpportunityForNotification(ownerId, opportunityId) : null;
  const qualificationChanged = previous && ((input.interestLevel !== undefined && input.interestLevel !== previous.interestLevel) || (input.needsWebsite !== undefined && input.needsWebsite !== previous.needsWebsite) || (input.needsScheduling !== undefined && input.needsScheduling !== previous.needsScheduling) || (input.needsPaidMedia !== undefined && input.needsPaidMedia !== previous.needsPaidMedia) || (input.budget !== undefined && String(input.budget ?? "") !== String(previous.budget ?? "")) || (input.qualificationNotes !== undefined && input.qualificationNotes !== previous.qualificationNotes));
  const followUpChanged = previous && ((input.nextFollowUpAt !== undefined && !sameDate(previous.nextFollowUpAt, input.nextFollowUpAt)) || (input.nextFollowUpNote !== undefined && (input.nextFollowUpNote ?? null) !== (previous.nextFollowUpNote ?? null)));
  const update = {
    ...input,
    potentialValue: input.potentialValue === undefined ? undefined : input.potentialValue.toFixed(2),
    proposalValue: input.proposalValue === undefined ? undefined : money(input.proposalValue),
    closedValue: input.closedValue === undefined ? undefined : money(input.closedValue),
    budget: input.budget === undefined ? undefined : money(input.budget),
  };
  await db.update(opportunities).set(update).where(and(eq(opportunities.id, opportunityId), eq(opportunities.ownerId, ownerId)));
  if (input.stage && previous && previous.stage !== input.stage) {
    await createStageNotification(ownerId, previous, input.stage);
    await createStageActivity(ownerId, previous, input.stage, responsibleName, "manual");
    await scheduleAutomatedTask(ownerId, opportunityId, input.stage);
  }
  if (previous && followUpChanged && input.nextFollowUpAt) {
    await createInternalActivity(ownerId, { companyId: previous.companyId, opportunityId, interactionType: "contato_agendado", note: followUpScheduledNote(input.nextFollowUpAt, input.nextFollowUpNote ?? null), stage: input.stage ?? previous.stage, responsibleName });
  }
  if (previous && qualificationChanged) await createInternalActivity(ownerId, { companyId: previous.companyId, opportunityId, interactionType: "qualificacao", note: "Qualificação comercial atualizada.", stage: input.stage ?? previous.stage, responsibleName });
}

export async function deleteLead(ownerId: number, opportunityId: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await db.delete(opportunities).where(and(eq(opportunities.ownerId, ownerId), eq(opportunities.id, opportunityId)));
}

export async function listSources(ownerId: number) {
  const db = await getDb();
  if (!db) return [];
  await ensureDefaultSources(ownerId);
  return db.select().from(prospectingSources).where(eq(prospectingSources.ownerId, ownerId)).orderBy(prospectingSources.name);
}

export async function ensureDefaultSources(ownerId: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  for (const source of defaultSources) {
    await db.insert(prospectingSources).values({ ownerId, ...source }).onDuplicateKeyUpdate({ set: { name: source.name } });
  }
}

export async function createSource(ownerId: number, input: { key: string; name: string }) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const result = await db.insert(prospectingSources).values({ ownerId, ...input });
  return { id: Number(result[0].insertId) };
}

export async function updateCompany(ownerId: number, companyId: number, input: {
  name?: string; segment?: string | null; city?: string | null; state?: string | null; phone?: string | null; whatsapp?: string | null; instagram?: string | null;
  website?: string | null; googleMapsUrl?: string | null; linkedinUrl?: string | null; sourceId?: number | null; notes?: string | null;
}) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  if (input.sourceId) await assertOwnedSource(ownerId, input.sourceId);
  await db.update(companies).set(input).where(and(eq(companies.ownerId, ownerId), eq(companies.id, companyId)));
}

export async function listCompanies(ownerId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ id: companies.id, name: companies.name, segment: companies.segment, city: companies.city, state: companies.state, phone: companies.phone, whatsapp: companies.whatsapp, sourceId: companies.sourceId, sourceName: prospectingSources.name, createdAt: companies.createdAt })
    .from(companies).leftJoin(prospectingSources, eq(companies.sourceId, prospectingSources.id)).where(eq(companies.ownerId, ownerId)).orderBy(desc(companies.updatedAt));
}

export async function getCompany(ownerId: number, companyId: number) {
  const db = await getDb();
  if (!db) return null;
  const company = (await db.select().from(companies).where(and(eq(companies.ownerId, ownerId), eq(companies.id, companyId))).limit(1))[0];
  if (!company) return null;
  const companyContacts = await listContacts(ownerId, companyId);
  const companyOpportunities = await db.select().from(opportunities).where(and(eq(opportunities.ownerId, ownerId), eq(opportunities.companyId, companyId))).orderBy(desc(opportunities.updatedAt));
  return { ...company, contacts: companyContacts, opportunities: companyOpportunities };
}

export async function createCompany(ownerId: number, input: { name: string; segment?: string; city?: string; state?: string; sourceId: number }) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await assertOwnedSource(ownerId, input.sourceId);
  const result = await db.insert(companies).values({ ownerId, ...input, segment: input.segment ?? null, city: input.city ?? null, state: input.state ?? null });
  return { id: Number(result[0].insertId) };
}

export async function deleteCompany(ownerId: number, companyId: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const deleted = await db.delete(companies).where(and(eq(companies.ownerId, ownerId), eq(companies.id, companyId)));
  if (Number(deleted[0].affectedRows ?? 0) === 0) throw new Error("Empresa não encontrada ou sem permissão para exclusão.");
}

export async function deleteCompanies(ownerId: number, companyIds: number[]) {
  const uniqueIds = Array.from(new Set(companyIds));
  if (!uniqueIds.length) return { deleted: 0 };
  for (const companyId of uniqueIds) await deleteCompany(ownerId, companyId);
  return { deleted: uniqueIds.length };
}

export async function listContacts(ownerId: number, companyId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ id: contacts.id, name: contacts.name, role: contacts.role, email: contacts.email, phone: contacts.phone, whatsapp: contacts.whatsapp, isPrimary: contacts.isPrimary, createdAt: contacts.createdAt })
    .from(contacts).innerJoin(companies, eq(contacts.companyId, companies.id)).where(and(eq(companies.ownerId, ownerId), eq(contacts.companyId, companyId))).orderBy(desc(contacts.isPrimary), contacts.name);
}

export async function createContact(ownerId: number, input: { companyId: number; name: string; role?: string; email?: string; phone?: string; whatsapp?: string; isPrimary?: boolean }) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const company = (await db.select({ id: companies.id }).from(companies).where(and(eq(companies.ownerId, ownerId), eq(companies.id, input.companyId))).limit(1))[0];
  if (!company) throw new Error("Empresa não encontrada");
  if (input.isPrimary) await db.update(contacts).set({ isPrimary: false }).where(eq(contacts.companyId, input.companyId));
  const result = await db.insert(contacts).values({ ...input, role: input.role ?? null, email: input.email ?? null, phone: input.phone ?? null, whatsapp: input.whatsapp ?? null, isPrimary: input.isPrimary ?? false });
  return { id: Number(result[0].insertId) };
}

export async function updateContact(ownerId: number, contactId: number, input: { name?: string; role?: string | null; email?: string | null; phone?: string | null; whatsapp?: string | null; isPrimary?: boolean }) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const record = (await db.select({ id: contacts.id, companyId: contacts.companyId }).from(contacts).innerJoin(companies, eq(contacts.companyId, companies.id)).where(and(eq(contacts.id, contactId), eq(companies.ownerId, ownerId))).limit(1))[0];
  if (!record) throw new Error("Contato não encontrado");
  if (input.isPrimary) await db.update(contacts).set({ isPrimary: false }).where(eq(contacts.companyId, record.companyId));
  await db.update(contacts).set(input).where(eq(contacts.id, contactId));
}

export async function deleteContact(ownerId: number, contactId: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const record = (await db.select({ id: contacts.id }).from(contacts).innerJoin(companies, eq(contacts.companyId, companies.id)).where(and(eq(contacts.id, contactId), eq(companies.ownerId, ownerId))).limit(1))[0];
  if (!record) throw new Error("Contato não encontrado");
  await db.delete(contacts).where(eq(contacts.id, contactId));
}

export async function updateSource(ownerId: number, sourceId: number, input: { name?: string; isActive?: boolean }) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await db.update(prospectingSources).set(input).where(and(eq(prospectingSources.ownerId, ownerId), eq(prospectingSources.id, sourceId)));
}

async function assertOwnedSource(ownerId: number, sourceId: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const source = (await db.select({ id: prospectingSources.id }).from(prospectingSources).where(and(eq(prospectingSources.ownerId, ownerId), eq(prospectingSources.id, sourceId), eq(prospectingSources.isActive, true))).limit(1))[0];
  if (!source) throw new Error("Fonte de prospecção não encontrada ou inativa.");
}

export async function deleteSource(ownerId: number, sourceId: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const inUse = await db.select({ count: sql<number>`count(*)` }).from(companies).where(and(eq(companies.ownerId, ownerId), eq(companies.sourceId, sourceId)));
  const guard = removalGuard("fonte", Number(inUse[0]?.count ?? 0));
  if (!guard.allowed) throw new Error(guard.message);
  await db.delete(prospectingSources).where(and(eq(prospectingSources.ownerId, ownerId), eq(prospectingSources.id, sourceId)));
}

export async function moveOpportunity(ownerId: number, opportunityId: number, stage: PipelineStage, responsibleName?: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const previous = await getOpportunityForNotification(ownerId, opportunityId);
  if (!previous) throw new Error("Oportunidade não encontrada");
  await db.update(opportunities).set({ stage }).where(and(eq(opportunities.id, opportunityId), eq(opportunities.ownerId, ownerId)));
  if (previous.stage !== stage) {
    await createStageNotification(ownerId, previous, stage);
    await createStageActivity(ownerId, previous, stage, responsibleName, "manual");
    await scheduleAutomatedTask(ownerId, opportunityId, stage);
  }
}

async function getOpportunityForNotification(ownerId: number, opportunityId: number) {
  const db = await getDb();
  if (!db) return null;
  return (await db.select({ id: opportunities.id, companyId: opportunities.companyId, stage: opportunities.stage, title: opportunities.title, companyName: companies.name, nextFollowUpAt: opportunities.nextFollowUpAt, nextFollowUpNote: opportunities.nextFollowUpNote, interestLevel: opportunities.interestLevel, needsWebsite: opportunities.needsWebsite, needsScheduling: opportunities.needsScheduling, needsPaidMedia: opportunities.needsPaidMedia, budget: opportunities.budget, qualificationNotes: opportunities.qualificationNotes })
    .from(opportunities).innerJoin(companies, eq(opportunities.companyId, companies.id))
    .where(and(eq(opportunities.ownerId, ownerId), eq(opportunities.id, opportunityId))).limit(1))[0] ?? null;
}

async function createStageNotification(ownerId: number, opportunity: NonNullable<Awaited<ReturnType<typeof getOpportunityForNotification>>>, stage: PipelineStage) {
  const title = stageNotificationTitle(stage);
  if (!title) return;
  const db = await getDb();
  if (!db) return;
  await db.insert(notifications).values({ ownerId, opportunityId: opportunity.id, kind: "stage_change", title, body: `${opportunity.companyName}: ${opportunity.title}` });
}

async function createStageActivity(ownerId: number, opportunity: NonNullable<Awaited<ReturnType<typeof getOpportunityForNotification>>>, stage: PipelineStage, responsibleName?: string | null, origin: "manual" | "automacao" = "manual") {
  await createInternalActivity(ownerId, { companyId: opportunity.companyId, opportunityId: opportunity.id, interactionType: "mudanca_etapa", note: stageChangeActivityNote(opportunity.stage, stage), stage, responsibleName, origin });
}

async function createInternalActivity(ownerId: number, input: { companyId: number; opportunityId: number; interactionType: typeof activities.interactionType.enumValues[number]; note: string; stage: PipelineStage; responsibleName?: string | null; occurredAt?: Date; origin?: "manual" | "automacao" }) {
  const db = await getDb();
  if (!db) return;
  const origin = input.origin ?? "manual";
  await db.insert(activities).values({ ownerId, companyId: input.companyId, opportunityId: input.opportunityId, type: "nota", channel: origin === "automacao" ? "automacao" : "manual", interactionType: input.interactionType, note: input.note, outcome: null, stageAtInteraction: input.stage, origin, responsibleName: input.responsibleName ?? null, occurredAt: input.occurredAt ?? new Date() });
}

async function getAutomationTaskContext(ownerId: number, opportunityId: number) {
  const db = await getDb();
  if (!db) return null;
  return (await db.select({ id: opportunities.id, companyId: companies.id, companyName: companies.name, stage: opportunities.stage, needsScheduling: opportunities.needsScheduling, segment: companies.segment, city: companies.city, state: companies.state, phone: companies.phone, whatsapp: companies.whatsapp, instagram: companies.instagram, website: companies.website, googleMapsUrl: companies.googleMapsUrl, linkedinUrl: companies.linkedinUrl, sourceName: prospectingSources.name })
    .from(opportunities).innerJoin(companies, eq(opportunities.companyId, companies.id)).leftJoin(prospectingSources, eq(companies.sourceId, prospectingSources.id))
    .where(and(eq(opportunities.ownerId, ownerId), eq(opportunities.id, opportunityId))).limit(1))[0] ?? null;
}

async function scheduleAutomatedTask(ownerId: number, opportunityId: number, stage: PipelineStage) {
  const db = await getDb();
  const plan = automatedFollowUpForStage(stage);
  const context = await getAutomationTaskContext(ownerId, opportunityId);
  if (!db || !plan || !context) return null;
  const now = new Date();
  const previousOpenTasks = await db.select({ title: automationTasks.title }).from(automationTasks).where(and(eq(automationTasks.ownerId, ownerId), eq(automationTasks.opportunityId, opportunityId), eq(automationTasks.status, "open")));
  if (previousOpenTasks.length) await db.update(automationTasks).set({ status: "dismissed", completedAt: now }).where(and(eq(automationTasks.ownerId, ownerId), eq(automationTasks.opportunityId, opportunityId), eq(automationTasks.status, "open")));
  const qualification = calculateOpportunityQualification(context);
  const messageDraft = buildCommercialMessageSuggestion({ companyName: context.companyName, segment: context.segment, city: context.city, state: context.state, website: context.website, instagram: context.instagram, whatsapp: context.whatsapp, qualification: qualification.classification });
  const taskResult = await db.insert(automationTasks).values({ ownerId, companyId: context.companyId, opportunityId, kind: plan.taskKind, status: "open", title: plan.title, dueAt: plan.dueAt, messageDraft, automationReason: `Criada automaticamente ao entrar na etapa ${STAGE_META[stage].label}.` });
  await db.update(opportunities).set({ nextFollowUpAt: plan.dueAt, nextFollowUpNote: `Automação: ${plan.title}` }).where(and(eq(opportunities.ownerId, ownerId), eq(opportunities.id, opportunityId)));
  if (previousOpenTasks.length) await createInternalActivity(ownerId, { companyId: context.companyId, opportunityId, interactionType: "observacao", note: `Automação dispensou ${previousOpenTasks.length} tarefa${previousOpenTasks.length === 1 ? " aberta" : "s abertas"} ao atualizar a etapa comercial.`, stage, origin: "automacao" });
  await createInternalActivity(ownerId, { companyId: context.companyId, opportunityId, interactionType: "contato_agendado", note: `Automação criou a tarefa “${plan.title}” e definiu o próximo contato para ${plan.dueAt.toLocaleString("pt-BR")}.`, stage, origin: "automacao" });
  return { id: Number(taskResult[0].insertId), dueAt: plan.dueAt };
}

async function prepareFutureWhatsAppBot(ownerId: number, opportunityId: number, automationTaskId: number) {
  const db = await getDb();
  const context = await getAutomationTaskContext(ownerId, opportunityId);
  if (!db || !context || context.stage !== "novo") return;
  const task = (await db.select({ messageDraft: automationTasks.messageDraft }).from(automationTasks).where(and(eq(automationTasks.ownerId, ownerId), eq(automationTasks.id, automationTaskId))).limit(1))[0];
  if (!task) return;
  const recipientPhone = context.whatsapp || context.phone || null;
  const state = initialWhatsAppBotState(recipientPhone);
  const inserted = await db.insert(whatsappBotConversations).values({ ownerId, companyId: context.companyId, opportunityId, automationTaskId, state, integrationStatus: "not_configured", messageLimit: 1, recipientPhone, initialMessageDraft: task.messageDraft }).onDuplicateKeyUpdate({ set: { updatedAt: new Date() } });
  if (Number(inserted[0].affectedRows ?? 0) === 1) {
    const note = state === "ready_initial" ? `Fluxo futuro de WhatsApp Business preparado. ${WHATSAPP_BOT_POLICY}` : "Fluxo futuro de WhatsApp Business bloqueado: a empresa não possui WhatsApp ou telefone cadastrado.";
    await createInternalActivity(ownerId, { companyId: context.companyId, opportunityId, interactionType: "observacao", note, stage: context.stage, origin: "automacao" });
  }
}

function sameDate(left: Date | null | undefined, right: Date | null | undefined) { return Number(left ?? 0) === Number(right ?? 0); }
function followUpScheduledNote(date: Date, note: string | null) { return `Próximo contato agendado para ${date.toLocaleString("pt-BR")}${note ? `. ${note}` : "."}`; }

export async function createActivity(ownerId: number, input: { opportunityId: number; companyId: number; type?: typeof activities.type.enumValues[number]; channel: typeof activities.channel.enumValues[number]; interactionType: typeof activities.interactionType.enumValues[number]; note: string; outcome?: string; occurredAt?: Date; stageAtInteraction?: PipelineStage; origin?: "manual" | "automacao"; responsibleName?: string | null }) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const opportunity = (await db.select({ companyId: opportunities.companyId, stage: opportunities.stage }).from(opportunities).where(and(eq(opportunities.id, input.opportunityId), eq(opportunities.ownerId, ownerId))).limit(1))[0];
  if (!opportunity || opportunity.companyId !== input.companyId) throw new Error("Oportunidade não encontrada para esta empresa.");
  await db.insert(activities).values({ ownerId, ...input, type: input.type ?? "nota", outcome: input.outcome ?? null, stageAtInteraction: input.stageAtInteraction ?? opportunity.stage, origin: input.origin ?? "manual", responsibleName: input.responsibleName ?? null, occurredAt: input.occurredAt ?? new Date() });
  if (input.interactionType !== "mudanca_etapa") await db.update(opportunities).set({ lastContactAt: input.occurredAt ?? new Date() }).where(and(eq(opportunities.id, input.opportunityId), eq(opportunities.ownerId, ownerId)));
  const automatedStage = automatedStageForInteraction(opportunity.stage, input.interactionType);
  if (automatedStage && automatedStage !== opportunity.stage) {
    await db.update(opportunities).set({ stage: automatedStage }).where(and(eq(opportunities.id, input.opportunityId), eq(opportunities.ownerId, ownerId)));
    await createStageActivity(ownerId, { id: input.opportunityId, companyId: opportunity.companyId, stage: opportunity.stage, title: "", companyName: "", nextFollowUpAt: null, nextFollowUpNote: null, interestLevel: null, needsWebsite: null, needsScheduling: null, needsPaidMedia: null, budget: null, qualificationNotes: null }, automatedStage, input.responsibleName, "automacao");
    await scheduleAutomatedTask(ownerId, input.opportunityId, automatedStage);
  }
}

export async function listAutomationTasks(ownerId: number, opportunityId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(automationTasks).where(and(eq(automationTasks.ownerId, ownerId), eq(automationTasks.opportunityId, opportunityId))).orderBy(desc(automationTasks.createdAt));
}

export async function updateAutomationTask(ownerId: number, taskId: number, input: { messageDraft?: string; status?: AutomationTaskStatus }) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const task = (await db.select().from(automationTasks).where(and(eq(automationTasks.ownerId, ownerId), eq(automationTasks.id, taskId))).limit(1))[0];
  if (!task) throw new Error("Tarefa automática não encontrada.");
  const status = input.status ?? task.status;
  await db.update(automationTasks).set({ ...input, completedAt: status === "open" ? null : new Date() }).where(and(eq(automationTasks.ownerId, ownerId), eq(automationTasks.id, taskId)));
  if (input.messageDraft !== undefined) await createInternalActivity(ownerId, { companyId: task.companyId, opportunityId: task.opportunityId, interactionType: "observacao", note: "Rascunho de mensagem automática revisado antes de qualquer envio.", stage: (await getAutomationTaskContext(ownerId, task.opportunityId))?.stage ?? "novo", origin: "manual" });
}

export async function executeAutomationTask(ownerId: number, taskId: number, input: { outcome?: string }, responsibleName?: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const task = (await db.select().from(automationTasks).where(and(eq(automationTasks.ownerId, ownerId), eq(automationTasks.id, taskId))).limit(1))[0];
  if (!task) throw new Error("Tarefa automática não encontrada.");
  if (task.status !== "open") return { executed: false as const, status: task.status };
  const opportunity = await getOpportunityForNotification(ownerId, task.opportunityId);
  if (!opportunity) throw new Error("Oportunidade não encontrada para esta tarefa.");
  const now = new Date();
  await db.update(automationTasks).set({ status: "completed", completedAt: now }).where(and(eq(automationTasks.ownerId, ownerId), eq(automationTasks.id, taskId), eq(automationTasks.status, "open")));
  await db.update(opportunities).set({ nextFollowUpAt: null, nextFollowUpNote: null, lastContactAt: now }).where(and(eq(opportunities.ownerId, ownerId), eq(opportunities.id, task.opportunityId)));
  await db.insert(activities).values({ ownerId, companyId: task.companyId, opportunityId: task.opportunityId, type: "nota", channel: "manual", interactionType: "contato_concluido", note: `Contato agendado “${task.title}” marcado como realizado manualmente.`, outcome: input.outcome ?? null, stageAtInteraction: opportunity.stage, origin: "manual", responsibleName: responsibleName ?? null, occurredAt: now });
  const nextStage = automatedStageForInteraction(opportunity.stage, "primeiro_contato") ?? opportunity.stage;
  if (nextStage !== opportunity.stage) {
    await db.update(opportunities).set({ stage: nextStage }).where(and(eq(opportunities.ownerId, ownerId), eq(opportunities.id, task.opportunityId)));
    await createStageActivity(ownerId, opportunity, nextStage, responsibleName, "automacao");
  }
  const nextTask = await scheduleAutomatedTask(ownerId, task.opportunityId, nextStage);
  return { executed: true as const, status: "completed" as const, nextStage, nextTaskId: nextTask?.id ?? null };
}

export type ActivityFilters = { query?: string; companyId?: number; interactionType?: typeof activities.interactionType.enumValues[number]; channel?: typeof activities.channel.enumValues[number]; fromDate?: Date; toDate?: Date; responsibleName?: string };

export async function listActivities(ownerId: number, filters: ActivityFilters = {}) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [eq(activities.ownerId, ownerId)];
  if (filters.companyId) conditions.push(eq(activities.companyId, filters.companyId));
  if (filters.interactionType) conditions.push(eq(activities.interactionType, filters.interactionType));
  if (filters.channel) conditions.push(eq(activities.channel, filters.channel));
  if (filters.fromDate) conditions.push(gte(activities.occurredAt, filters.fromDate));
  if (filters.toDate) conditions.push(lte(activities.occurredAt, filters.toDate));
  if (filters.query) conditions.push(like(companies.name, `%${filters.query}%`));
  if (filters.responsibleName) conditions.push(like(activities.responsibleName, `%${filters.responsibleName}%`));
  return db.select({
    id: activities.id, companyId: activities.companyId, opportunityId: activities.opportunityId, type: activities.type, channel: activities.channel, interactionType: activities.interactionType,
    note: activities.note, outcome: activities.outcome, occurredAt: activities.occurredAt, stageAtInteraction: activities.stageAtInteraction, origin: activities.origin, responsibleName: activities.responsibleName,
    companyName: companies.name, segment: companies.segment, opportunityTitle: opportunities.title,
  }).from(activities).innerJoin(companies, eq(activities.companyId, companies.id)).leftJoin(opportunities, eq(activities.opportunityId, opportunities.id)).where(and(...conditions)).orderBy(desc(activities.occurredAt));
}

const openStages = ["novo", "contato_inicial", "aguardando_resposta", "interessado", "qualificado", "negociacao", "proposta_enviada"] as const;

export async function getCommercialAlerts(ownerId: number, filters: Pick<ActivityFilters, "companyId" | "query"> = {}) {
  const db = await getDb();
  if (!db) return { alerts: [], summary: { overdue: 0, today: 0, total: 0 } };
  const conditions = [eq(opportunities.ownerId, ownerId), inArray(opportunities.stage, [...openStages])];
  if (filters.companyId) conditions.push(eq(opportunities.companyId, filters.companyId));
  if (filters.query) conditions.push(like(companies.name, `%${filters.query}%`));
  const [rows, activityRows] = await Promise.all([
    db.select({ id: opportunities.id, companyId: companies.id, companyName: companies.name, stage: opportunities.stage, needsScheduling: opportunities.needsScheduling, nextFollowUpAt: opportunities.nextFollowUpAt, lastContactAt: opportunities.lastContactAt, updatedAt: opportunities.updatedAt, createdAt: opportunities.createdAt, segment: companies.segment, city: companies.city, state: companies.state, phone: companies.phone, whatsapp: companies.whatsapp, instagram: companies.instagram, website: companies.website, googleMapsUrl: companies.googleMapsUrl, linkedinUrl: companies.linkedinUrl, sourceName: prospectingSources.name })
      .from(opportunities).innerJoin(companies, eq(opportunities.companyId, companies.id)).leftJoin(prospectingSources, eq(companies.sourceId, prospectingSources.id)).where(and(...conditions)),
    db.select({ opportunityId: activities.opportunityId, occurredAt: activities.occurredAt, interactionType: activities.interactionType }).from(activities).where(eq(activities.ownerId, ownerId)),
  ]);
  const activityByOpportunity = new Map<number, { lastActivityAt: Date; hasInteraction: boolean }>();
  for (const activity of activityRows) {
    if (!activity.opportunityId) continue;
    const prior = activityByOpportunity.get(activity.opportunityId);
    const isCommercialInteraction = !["oportunidade_criada", "empresa_importada", "qualificacao", "mudanca_etapa", "contato_agendado"].includes(activity.interactionType);
    activityByOpportunity.set(activity.opportunityId, { lastActivityAt: !prior || activity.occurredAt > prior.lastActivityAt ? activity.occurredAt : prior.lastActivityAt, hasInteraction: Boolean(prior?.hasInteraction || isCommercialInteraction) });
  }
  const alerts = buildAutomationAlerts(rows.map(row => {
    const activity = activityByOpportunity.get(row.id);
    const qualification = calculateOpportunityQualification({ name: row.companyName, segment: row.segment, city: row.city, state: row.state, phone: row.phone, whatsapp: row.whatsapp, instagram: row.instagram, website: row.website, googleMapsUrl: row.googleMapsUrl, linkedinUrl: row.linkedinUrl, sourceName: row.sourceName, needsScheduling: row.needsScheduling });
    const lastMovementAt = [row.createdAt, row.updatedAt, row.lastContactAt, activity?.lastActivityAt].filter((value): value is Date => Boolean(value)).sort((left, right) => Number(right) - Number(left))[0] ?? row.createdAt;
    return { id: row.id, companyId: row.companyId, companyName: row.companyName, stage: row.stage, nextFollowUpAt: row.nextFollowUpAt, qualification: qualification.classification, hasInteraction: activity?.hasInteraction ?? false, lastMovementAt };
  }));
  return { alerts, summary: { overdue: alerts.filter(alert => alert.kind === "follow_up_overdue").length, today: alerts.filter(alert => alert.kind === "follow_up_today").length, total: alerts.length } };
}

export async function listFollowUpAgenda(ownerId: number, filters: ActivityFilters = {}) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [eq(opportunities.ownerId, ownerId), inArray(opportunities.stage, [...openStages]), sql`${opportunities.nextFollowUpAt} is not null`];
  if (filters.companyId) conditions.push(eq(opportunities.companyId, filters.companyId));
  if (filters.query) conditions.push(like(companies.name, `%${filters.query}%`));
  if (filters.fromDate) conditions.push(gte(opportunities.nextFollowUpAt, filters.fromDate));
  if (filters.toDate) conditions.push(lte(opportunities.nextFollowUpAt, filters.toDate));
  const rows = await db.select({ id: opportunities.id, companyId: companies.id, companyName: companies.name, title: opportunities.title, stage: opportunities.stage, needsScheduling: opportunities.needsScheduling, nextFollowUpAt: opportunities.nextFollowUpAt, nextFollowUpNote: opportunities.nextFollowUpNote, potentialValue: opportunities.potentialValue, segment: companies.segment, city: companies.city, state: companies.state, phone: companies.phone, whatsapp: companies.whatsapp, instagram: companies.instagram, website: companies.website, googleMapsUrl: companies.googleMapsUrl, linkedinUrl: companies.linkedinUrl })
    .from(opportunities).innerJoin(companies, eq(opportunities.companyId, companies.id)).where(and(...conditions)).orderBy(opportunities.nextFollowUpAt);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
  const afterTomorrow = new Date(tomorrow); afterTomorrow.setDate(afterTomorrow.getDate() + 1);
  return rows.map(row => ({ ...row, qualification: calculateOpportunityQualification({ name: row.companyName, segment: row.segment, city: row.city, state: row.state, phone: row.phone, whatsapp: row.whatsapp, instagram: row.instagram, website: row.website, googleMapsUrl: row.googleMapsUrl, linkedinUrl: row.linkedinUrl, needsScheduling: row.needsScheduling }), bucket: row.nextFollowUpAt! < today ? "overdue" as const : row.nextFollowUpAt! < tomorrow ? "today" as const : row.nextFollowUpAt! < afterTomorrow ? "tomorrow" as const : "upcoming" as const }));
}

export async function getActivityOverview(ownerId: number, filters: ActivityFilters = {}) {
  const [items, agenda, alertOverview] = await Promise.all([listActivities(ownerId, filters), listFollowUpAgenda(ownerId, filters), getCommercialAlerts(ownerId, filters)]);
  const filteredAgendaSummary = {
    overdue: agenda.filter(item => item.bucket === "overdue").length,
    today: agenda.filter(item => item.bucket === "today").length,
  };
  const db = await getDb();
  if (!db) return { items, agenda, alerts: alertOverview.alerts, summary: { interactions: 0, activeOpportunities: 0, overdue: filteredAgendaSummary.overdue, today: filteredAgendaSummary.today } };
  const activeConditions = [eq(opportunities.ownerId, ownerId), inArray(opportunities.stage, [...openStages])];
  if (filters.companyId) activeConditions.push(eq(opportunities.companyId, filters.companyId));
  if (filters.query) activeConditions.push(like(companies.name, `%${filters.query}%`));
  const activeRow = (await db.select({ count: sql<number>`count(*)` }).from(opportunities).innerJoin(companies, eq(opportunities.companyId, companies.id)).where(and(...activeConditions)))[0];
  return { items, agenda, alerts: alertOverview.alerts, summary: { interactions: items.length, activeOpportunities: Number(activeRow?.count ?? 0), overdue: filteredAgendaSummary.overdue, today: filteredAgendaSummary.today } };
}

export async function completeFollowUp(ownerId: number, opportunityId: number, input: { outcome?: string; nextFollowUpAt?: Date | null; nextFollowUpNote?: string | null }, responsibleName?: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const opportunity = await getOpportunityForNotification(ownerId, opportunityId);
  if (!opportunity?.nextFollowUpAt) throw new Error("Não há próximo contato pendente nesta oportunidade.");
  await db.update(opportunities).set({ nextFollowUpAt: input.nextFollowUpAt ?? null, nextFollowUpNote: input.nextFollowUpNote ?? null, lastContactAt: new Date() }).where(and(eq(opportunities.ownerId, ownerId), eq(opportunities.id, opportunityId)));
  await createInternalActivity(ownerId, { companyId: opportunity.companyId, opportunityId, interactionType: "contato_concluido", note: "Próximo contato concluído.", stage: opportunity.stage, responsibleName });
  if (input.nextFollowUpAt) await createInternalActivity(ownerId, { companyId: opportunity.companyId, opportunityId, interactionType: "contato_agendado", note: followUpScheduledNote(input.nextFollowUpAt, input.nextFollowUpNote ?? null), stage: opportunity.stage, responsibleName });
}

export async function listNotifications(ownerId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({
    id: notifications.id, kind: notifications.kind, title: notifications.title, body: notifications.body, readAt: notifications.readAt, createdAt: notifications.createdAt,
    opportunityId: notifications.opportunityId, opportunityTitle: opportunities.title, companyName: companies.name,
  }).from(notifications).leftJoin(opportunities, eq(notifications.opportunityId, opportunities.id)).leftJoin(companies, eq(opportunities.companyId, companies.id))
    .where(eq(notifications.ownerId, ownerId)).orderBy(desc(notifications.createdAt)).limit(30);
}

export async function ensurePreferences(ownerId: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await db.insert(crmPreferences).values({ ownerId }).onDuplicateKeyUpdate({ set: { updatedAt: new Date() } });
  return (await db.select().from(crmPreferences).where(eq(crmPreferences.ownerId, ownerId)).limit(1))[0]!;
}

export async function saveReminderSchedule(ownerId: number, cron: string, taskUid: string) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  await db.update(crmPreferences).set({ reminderCheckCron: cron, scheduleCronTaskUid: taskUid }).where(eq(crmPreferences.ownerId, ownerId));
}

export async function getOwnerForReminderSchedule(taskUid: string) {
  const db = await getDb();
  if (!db) return null;
  const row = (await db.select({ ownerId: crmPreferences.ownerId }).from(crmPreferences).where(eq(crmPreferences.scheduleCronTaskUid, taskUid)).limit(1))[0];
  return row?.ownerId ?? null;
}

export async function markNotificationRead(ownerId: number, notificationId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.ownerId, ownerId), eq(notifications.id, notificationId)));
}

export async function scanFollowUps(ownerId: number) {
  const db = await getDb();
  if (!db) return { created: 0 };
  const now = new Date();
  const threshold = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
  const candidates = await db.select({ id: opportunities.id, title: opportunities.title, nextFollowUpAt: opportunities.nextFollowUpAt, companyName: companies.name })
    .from(opportunities).innerJoin(companies, eq(opportunities.companyId, companies.id))
    .where(and(eq(opportunities.ownerId, ownerId), inArray(opportunities.stage, ["novo", "contato_inicial", "aguardando_resposta", "interessado", "qualificado", "negociacao", "proposta_enviada"]), lte(opportunities.nextFollowUpAt, threshold)));
  const notificationRows = await db.select({ opportunityId: notifications.opportunityId, kind: notifications.kind }).from(notifications)
    .where(and(eq(notifications.ownerId, ownerId), gte(notifications.createdAt, startOfDay), inArray(notifications.kind, ["follow_up_due", "follow_up_overdue"])));
  const existing = new Set(notificationRows.map(row => `${row.opportunityId}-${row.kind}`));
  const candidateById = new Map(candidates.map(candidate => [candidate.id, candidate]));
  const rowsToCreate = buildFollowUpNotifications(candidates, existing, now).flatMap(notification => {
    const candidate = candidateById.get(notification.opportunityId);
    if (!candidate) return [];
    return [{ ownerId, opportunityId: candidate.id, kind: notification.kind, title: notification.kind === "follow_up_overdue" ? "Acompanhamento atrasado" : "Acompanhamento próximo", body: `${candidate.companyName}: ${candidate.title}` }];
  });
  if (rowsToCreate.length) await db.insert(notifications).values(rowsToCreate);
  const automationAlerts = await scanAutomationAttention(ownerId);
  return { created: rowsToCreate.length + automationAlerts.created };
}

export async function scanAutomationAttention(ownerId: number) {
  const db = await getDb();
  if (!db) return { created: 0 };
  const now = new Date();
  const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
  const alertOverview = await getCommercialAlerts(ownerId);
  const stalled = alertOverview.alerts.filter(alert => alert.kind === "stalled_opportunity");
  if (!stalled.length) return { created: 0 };
  const existing = await db.select({ opportunityId: notifications.opportunityId }).from(notifications).where(and(eq(notifications.ownerId, ownerId), eq(notifications.kind, "automation_attention"), gte(notifications.createdAt, startOfDay)));
  const existingIds = new Set(existing.map(row => row.opportunityId));
  const rows = stalled.filter(alert => !existingIds.has(alert.opportunityId)).map(alert => ({ ownerId, opportunityId: alert.opportunityId, kind: "automation_attention" as const, title: "Acompanhamento comercial necessário", body: `${alert.companyName}: ${alert.title.toLocaleLowerCase()}.` }));
  if (rows.length) await db.insert(notifications).values(rows);
  return { created: rows.length };
}

export async function seedDemoData(ownerId: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");
  const existing = await db.select({ count: sql<number>`count(*)` }).from(companies).where(eq(companies.ownerId, ownerId));
  if (Number(existing[0]?.count ?? 0) > 0) return { seeded: false };
  await ensureDefaultSources(ownerId);
  const sourceRows = await db.select({ id: prospectingSources.id, key: prospectingSources.key }).from(prospectingSources).where(eq(prospectingSources.ownerId, ownerId));
  const sourceIds = new Map(sourceRows.map(source => [source.key, source.id]));
  const today = new Date();
  const inDays = (days: number) => new Date(today.getTime() + days * 24 * 60 * 60 * 1000);
  const fixtureCompanies = [
    { name: "Clínica Aurora", segment: "Saúde", city: "Curitiba", state: "PR", source: "google_maps" as const, stage: "qualificado" as const, value: 7800, interest: "muito_alto" as const, followUp: inDays(1) },
    { name: "Lumina Arquitetura", segment: "Arquitetura", city: "São Paulo", state: "SP", source: "instagram" as const, stage: "negociacao" as const, value: 12500, interest: "alto" as const, followUp: inDays(-1) },
    { name: "Vértice Contábil", segment: "Contabilidade", city: "Belo Horizonte", state: "MG", source: "linkedin" as const, stage: "proposta_enviada" as const, value: 6400, interest: "alto" as const, followUp: inDays(2) },
    { name: "Norte Studio", segment: "Design", city: "Florianópolis", state: "SC", source: "pesquisa_web" as const, stage: "interessado" as const, value: 4900, interest: "medio" as const, followUp: inDays(4) },
    { name: "Ponto & Pão", segment: "Gastronomia", city: "Porto Alegre", state: "RS", source: "lead_hunter" as const, stage: "contato_inicial" as const, value: 3600, interest: "medio" as const, followUp: inDays(0) },
    { name: "Alma Ativa", segment: "Bem-estar", city: "Rio de Janeiro", state: "RJ", source: "google_maps" as const, stage: "ganho" as const, value: 8900, interest: "muito_alto" as const, followUp: null },
    { name: "Cais Engenharia", segment: "Engenharia", city: "Recife", state: "PE", source: "pesquisa_web" as const, stage: "perdido" as const, value: 11200, interest: "baixo" as const, followUp: null },
  ];
  for (const fixture of fixtureCompanies) {
    const companyResult = await db.insert(companies).values({ ownerId, name: fixture.name, segment: fixture.segment, city: fixture.city, state: fixture.state, sourceId: sourceIds.get(fixture.source) ?? null, phone: "(00) 0000-0000", notes: "Empresa fictícia criada exclusivamente para demonstrar o MVP." });
    const companyId = Number(companyResult[0].insertId);
    const opportunityResult = await db.insert(opportunities).values({
      ownerId, companyId, title: `Projeto digital — ${fixture.name}`, stage: fixture.stage, potentialValue: fixture.value.toFixed(2),
      proposalValue: fixture.stage === "proposta_enviada" ? fixture.value.toFixed(2) : null, closedValue: fixture.stage === "ganho" ? fixture.value.toFixed(2) : null,
      interestLevel: fixture.interest, nextFollowUpAt: fixture.followUp, needsWebsite: true, needsScheduling: fixture.stage === "qualificado" || fixture.stage === "negociacao", needsPaidMedia: fixture.stage === "negociacao",
      qualificationNotes: "Registro de demonstração para visualização do fluxo comercial.",
    });
    const opportunityId = Number(opportunityResult[0].insertId);
    await db.insert(contacts).values({ companyId, name: `Contato ${fixture.name}`, role: "Responsável comercial", email: "contato@exemplo.com", isPrimary: true });
    await db.insert(activities).values({ ownerId, companyId, opportunityId, type: "nota", note: "Registro inicial criado para a demonstração do CRM.", outcome: "Aguardando próximo passo", occurredAt: today });
  }
  await db.insert(crmPreferences).values({ ownerId }).onDuplicateKeyUpdate({ set: { updatedAt: new Date() } });
  return { seeded: true };
}
