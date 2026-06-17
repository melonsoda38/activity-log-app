import type Database from "better-sqlite3";
import { NotFoundError } from "../../http/errors.js";
import type { ActivitySuggestion, ActivitySuggestionInput } from "./activitySuggestionSchemas.js";

type ActivitySuggestionRow = {
  id: number;
  title: string;
  last_category: string | null;
  usage_count: number;
  created_at: string;
  updated_at: string;
};

export function listActivitySuggestions(db: Database.Database): ActivitySuggestion[] {
  const rows = db
    .prepare(
      `SELECT id, title, last_category, usage_count, created_at, updated_at
       FROM activity_suggestions
       ORDER BY updated_at DESC, title ASC`
    )
    .all() as ActivitySuggestionRow[];

  return rows.map(mapActivitySuggestionRow);
}

export function upsertActivitySuggestion(
  db: Database.Database,
  input: ActivitySuggestionInput
): ActivitySuggestion {
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO activity_suggestions (title, last_category, usage_count, created_at, updated_at)
     VALUES (?, ?, 1, ?, ?)
     ON CONFLICT(title) DO UPDATE SET
       last_category = excluded.last_category,
       usage_count = usage_count + 1,
       updated_at = excluded.updated_at`
  ).run(input.title, input.lastCategory, now, now);

  return getActivitySuggestionByTitleOrThrow(db, input.title);
}

export function deleteActivitySuggestion(db: Database.Database, id: number): void {
  const result = db.prepare("DELETE FROM activity_suggestions WHERE id = ?").run(id);

  if (result.changes === 0) {
    throw new NotFoundError("Activity suggestion not found");
  }
}

function getActivitySuggestionByTitleOrThrow(db: Database.Database, title: string): ActivitySuggestion {
  const row = db
    .prepare(
      `SELECT id, title, last_category, usage_count, created_at, updated_at
       FROM activity_suggestions
       WHERE title = ?`
    )
    .get(title) as ActivitySuggestionRow | undefined;

  if (!row) {
    throw new NotFoundError("Activity suggestion not found");
  }

  return mapActivitySuggestionRow(row);
}

function mapActivitySuggestionRow(row: ActivitySuggestionRow): ActivitySuggestion {
  return {
    id: row.id,
    title: row.title,
    lastCategory: row.last_category,
    usageCount: row.usage_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}
