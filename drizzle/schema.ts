import { relations } from "drizzle-orm";
import { boolean, decimal, index, int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { ACTIVITY_CHANNELS, ACTIVITY_TYPES, INTERACTION_TYPES, INTEREST_LEVELS, PIPELINE_STAGES } from "../shared/crm";
import { AUTOMATION_TASK_KINDS, AUTOMATION_TASK_STATUSES } from "../shared/commercial-automation";
import { WHATSAPP_BOT_STATES } from "../shared/whatsapp-bot";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const prospectingSources = mysqlTable("prospectingSources", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull().references(() => users.id, { onDelete: "cascade" }),
  key: varchar("key", { length: 80 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [index("sources_owner_idx").on(table.ownerId), uniqueIndex("sources_owner_key_idx").on(table.ownerId, table.key)]);

export const prospectingSearches = mysqlTable("prospectingSearches", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull().references(() => users.id, { onDelete: "cascade" }),
  segment: varchar("segment", { length: 160 }).notNull(),
  city: varchar("city", { length: 120 }).notNull(),
  state: varchar("state", { length: 2 }).notNull(),
  sourceKeys: text("sourceKeys").notNull(),
  prioritizeWithoutWebsite: boolean("prioritizeWithoutWebsite").default(true).notNull(),
  requestedResults: int("requestedResults").notNull().default(50),
  totalFound: int("totalFound").notNull().default(0),
  withoutWebsiteCount: int("withoutWebsiteCount").notNull().default(0),
  withWhatsappCount: int("withWhatsappCount").notNull().default(0),
  withInstagramCount: int("withInstagramCount").notNull().default(0),
  importedCount: int("importedCount").notNull().default(0),
  isDemo: boolean("isDemo").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("searches_owner_idx").on(table.ownerId), index("searches_created_idx").on(table.createdAt)]);

export const prospectingResults = mysqlTable("prospectingResults", {
  id: int("id").autoincrement().primaryKey(),
  searchId: int("searchId").notNull().references(() => prospectingSearches.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  segment: varchar("segment", { length: 160 }),
  address: varchar("address", { length: 500 }),
  city: varchar("city", { length: 120 }),
  state: varchar("state", { length: 2 }),
  phone: varchar("phone", { length: 32 }),
  whatsapp: varchar("whatsapp", { length: 32 }),
  instagram: varchar("instagram", { length: 255 }),
  website: varchar("website", { length: 500 }),
  googleMapsUrl: varchar("googleMapsUrl", { length: 500 }),
  linkedinUrl: varchar("linkedinUrl", { length: 500 }),
  sourceKey: varchar("sourceKey", { length: 80 }).notNull(),
  sourceLabel: varchar("sourceLabel", { length: 160 }).notNull(),
  provider: varchar("provider", { length: 40 }).notNull().default("demo"),
  providerPlaceId: varchar("providerPlaceId", { length: 255 }),
  rating: decimal("rating", { precision: 3, scale: 1 }),
  reviewCount: int("reviewCount"),
  opportunity: varchar("opportunity", { length: 20 }).notNull().default("media"),
  notes: text("notes"),
  importedCompanyId: int("importedCompanyId").references(() => companies.id, { onDelete: "set null" }),
  importedAt: timestamp("importedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("results_search_idx").on(table.searchId), index("results_imported_idx").on(table.importedCompanyId), index("results_provider_place_idx").on(table.provider, table.providerPlaceId)]);

export const companies = mysqlTable("companies", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  segment: varchar("segment", { length: 160 }),
  address: varchar("address", { length: 500 }),
  city: varchar("city", { length: 120 }),
  state: varchar("state", { length: 2 }),
  phone: varchar("phone", { length: 32 }),
  whatsapp: varchar("whatsapp", { length: 32 }),
  instagram: varchar("instagram", { length: 255 }),
  website: varchar("website", { length: 500 }),
  googleMapsUrl: varchar("googleMapsUrl", { length: 500 }),
  googlePlaceId: varchar("googlePlaceId", { length: 255 }),
  linkedinUrl: varchar("linkedinUrl", { length: 500 }),
  sourceId: int("sourceId").references(() => prospectingSources.id, { onDelete: "set null" }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [index("companies_owner_idx").on(table.ownerId), index("companies_source_rel_idx").on(table.sourceId), uniqueIndex("companies_owner_google_place_idx").on(table.ownerId, table.googlePlaceId)]);

export const contacts = mysqlTable("contacts", {
  id: int("id").autoincrement().primaryKey(),
  companyId: int("companyId").notNull().references(() => companies.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 180 }).notNull(),
  role: varchar("role", { length: 160 }),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 32 }),
  whatsapp: varchar("whatsapp", { length: 32 }),
  isPrimary: boolean("isPrimary").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [index("contacts_company_idx").on(table.companyId)]);

export const opportunities = mysqlTable("opportunities", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull().references(() => users.id, { onDelete: "cascade" }),
  companyId: int("companyId").notNull().references(() => companies.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 255 }).notNull(),
  stage: mysqlEnum("stage", PIPELINE_STAGES).notNull().default("novo"),
  potentialValue: decimal("potentialValue", { precision: 12, scale: 2 }).notNull().default("0"),
  proposalValue: decimal("proposalValue", { precision: 12, scale: 2 }),
  closedValue: decimal("closedValue", { precision: 12, scale: 2 }),
  paymentMethod: varchar("paymentMethod", { length: 120 }),
  financialStatus: varchar("financialStatus", { length: 120 }),
  interestLevel: mysqlEnum("interestLevel", INTEREST_LEVELS),
  needsWebsite: boolean("needsWebsite"),
  needsScheduling: boolean("needsScheduling"),
  needsPaidMedia: boolean("needsPaidMedia"),
  budget: decimal("budget", { precision: 12, scale: 2 }),
  qualificationNotes: text("qualificationNotes"),
  lossReason: text("lossReason"),
  lastContactAt: timestamp("lastContactAt"),
  nextFollowUpAt: timestamp("nextFollowUpAt"),
  nextFollowUpNote: text("nextFollowUpNote"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  index("opportunities_owner_idx").on(table.ownerId),
  index("opportunities_company_idx").on(table.companyId),
  index("opportunities_stage_idx").on(table.stage),
  index("opportunities_follow_up_idx").on(table.nextFollowUpAt),
]);

export const activities = mysqlTable("activities", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull().references(() => users.id, { onDelete: "cascade" }),
  companyId: int("companyId").notNull().references(() => companies.id, { onDelete: "cascade" }),
  opportunityId: int("opportunityId").references(() => opportunities.id, { onDelete: "cascade" }),
  type: mysqlEnum("type", ACTIVITY_TYPES).notNull().default("nota"),
  channel: mysqlEnum("channel", ACTIVITY_CHANNELS).notNull().default("outro"),
  interactionType: mysqlEnum("interactionType", INTERACTION_TYPES).notNull().default("outro"),
  note: text("note").notNull(),
  outcome: varchar("outcome", { length: 255 }),
  stageAtInteraction: mysqlEnum("stageAtInteraction", PIPELINE_STAGES),
  origin: mysqlEnum("origin", ["manual", "automacao"]).notNull().default("manual"),
  responsibleName: varchar("responsibleName", { length: 255 }),
  occurredAt: timestamp("occurredAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("activities_owner_idx").on(table.ownerId), index("activities_opportunity_idx").on(table.opportunityId)]);

export const notifications = mysqlTable("notifications", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull().references(() => users.id, { onDelete: "cascade" }),
  opportunityId: int("opportunityId").references(() => opportunities.id, { onDelete: "cascade" }),
  kind: mysqlEnum("kind", ["follow_up_due", "follow_up_overdue", "stage_change", "opportunity_created", "automation_attention"]).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  body: text("body").notNull(),
  readAt: timestamp("readAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("notifications_owner_idx").on(table.ownerId), index("notifications_opportunity_idx").on(table.opportunityId)]);

export const automationTasks = mysqlTable("automationTasks", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull().references(() => users.id, { onDelete: "cascade" }),
  companyId: int("companyId").notNull().references(() => companies.id, { onDelete: "cascade" }),
  opportunityId: int("opportunityId").notNull().references(() => opportunities.id, { onDelete: "cascade" }),
  kind: mysqlEnum("kind", AUTOMATION_TASK_KINDS).notNull(),
  status: mysqlEnum("status", AUTOMATION_TASK_STATUSES).notNull().default("open"),
  title: varchar("title", { length: 255 }).notNull(),
  dueAt: timestamp("dueAt").notNull(),
  messageDraft: text("messageDraft").notNull(),
  automationReason: text("automationReason").notNull(),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [index("automation_tasks_owner_idx").on(table.ownerId), index("automation_tasks_opportunity_idx").on(table.opportunityId), index("automation_tasks_status_due_idx").on(table.status, table.dueAt)]);

export const whatsappBotConversations = mysqlTable("whatsappBotConversations", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull().references(() => users.id, { onDelete: "cascade" }),
  companyId: int("companyId").notNull().references(() => companies.id, { onDelete: "cascade" }),
  opportunityId: int("opportunityId").notNull().references(() => opportunities.id, { onDelete: "cascade" }),
  automationTaskId: int("automationTaskId").references(() => automationTasks.id, { onDelete: "set null" }),
  state: mysqlEnum("state", WHATSAPP_BOT_STATES).notNull(),
  integrationStatus: mysqlEnum("integrationStatus", ["not_configured", "ready"]).notNull().default("not_configured"),
  messageLimit: int("messageLimit").notNull().default(1),
  recipientPhone: varchar("recipientPhone", { length: 32 }),
  initialMessageDraft: text("initialMessageDraft").notNull(),
  sentAt: timestamp("sentAt"),
  lastInboundAt: timestamp("lastInboundAt"),
  handoffAt: timestamp("handoffAt"),
  closedAt: timestamp("closedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [uniqueIndex("whatsapp_bot_owner_opportunity_idx").on(table.ownerId, table.opportunityId), index("whatsapp_bot_state_idx").on(table.state), index("whatsapp_bot_task_idx").on(table.automationTaskId)]);

export const crmPreferences = mysqlTable("crmPreferences", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  reminderLeadHours: int("reminderLeadHours").notNull().default(24),
  reminderCheckCron: varchar("reminderCheckCron", { length: 64 }).notNull().default("0 0 12 * * *"),
  scheduleCronTaskUid: varchar("scheduleCronTaskUid", { length: 65 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  companies: many(companies),
  prospectingSources: many(prospectingSources),
  opportunities: many(opportunities),
  activities: many(activities),
  notifications: many(notifications),
  automationTasks: many(automationTasks),
  whatsappBotConversations: many(whatsappBotConversations),
}));

export const companiesRelations = relations(companies, ({ one, many }) => ({
  owner: one(users, { fields: [companies.ownerId], references: [users.id] }),
  sourceRelation: one(prospectingSources, { fields: [companies.sourceId], references: [prospectingSources.id] }),
  contacts: many(contacts),
  opportunities: many(opportunities),
  activities: many(activities),
  automationTasks: many(automationTasks),
  whatsappBotConversations: many(whatsappBotConversations),
}));

export const prospectingSourcesRelations = relations(prospectingSources, ({ one, many }) => ({
  owner: one(users, { fields: [prospectingSources.ownerId], references: [users.id] }),
  companies: many(companies),
}));

export const opportunitiesRelations = relations(opportunities, ({ one, many }) => ({
  owner: one(users, { fields: [opportunities.ownerId], references: [users.id] }),
  company: one(companies, { fields: [opportunities.companyId], references: [companies.id] }),
  activities: many(activities),
  notifications: many(notifications),
  automationTasks: many(automationTasks),
  whatsappBotConversations: many(whatsappBotConversations),
}));

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Company = typeof companies.$inferSelect;
export type Opportunity = typeof opportunities.$inferSelect;
