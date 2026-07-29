import { sql } from "drizzle-orm";
import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const workspaces = sqliteTable("workspaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const generatedApps = sqliteTable("generated_apps", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  parentId: text("parent_id"),
  name: text("name").notNull(),
  type: text("type").notNull(),
  template: text("template").notNull(),
  prompt: text("prompt").notNull(),
  summary: text("summary").notNull(),
  sourceCode: text("source_code").notNull().default(""),
  productSpec: text("product_spec").notNull().default("{}"),
  agentEvents: text("agent_events").notNull().default("[]"),
  review: text("review").notNull().default("{}"),
  provider: text("provider").notNull().default("legacy"),
  model: text("model").notNull().default("template"),
  version: integer("version").notNull().default(1),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const generationQuotas = sqliteTable(
  "generation_quotas",
  {
    identity: text("identity").notNull(),
    quotaDate: text("quota_date").notNull(),
    usageCount: integer("usage_count").notNull().default(0),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [primaryKey({ columns: [table.identity, table.quotaDate] })],
);
