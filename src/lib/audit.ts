import "server-only";
import { db, schema, type Tx } from "@/db";

type Exec = typeof db | Tx;

export async function writeAudit(
  ex: Exec,
  e: { userId: number | null; action: "CREATE" | "UPDATE" | "DELETE" | "LOGIN"; entity: string; entityId?: string | number | null; before?: unknown; after?: unknown; reason?: string | null },
) {
  await ex.insert(schema.auditLogs).values({
    userId: e.userId,
    action: e.action,
    entity: e.entity,
    entityId: e.entityId != null ? String(e.entityId) : null,
    before: e.before ?? null,
    after: e.after ?? null,
    reason: e.reason ?? null,
  });
}

/** only the fields that changed */
export function diff<T extends Record<string, unknown>>(before: T, after: Partial<T>) {
  const b: Record<string, unknown> = {};
  const a: Record<string, unknown> = {};
  for (const k of Object.keys(after)) {
    const x = before[k] instanceof Date ? (before[k] as Date).toISOString() : before[k];
    const y = after[k] instanceof Date ? (after[k] as Date).toISOString() : after[k];
    if (JSON.stringify(x ?? null) !== JSON.stringify(y ?? null)) {
      b[k] = x ?? null;
      a[k] = y ?? null;
    }
  }
  return { before: b, after: a, changed: Object.keys(a).length > 0 };
}
