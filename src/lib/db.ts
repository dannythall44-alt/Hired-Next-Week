/**
 * Execute a SQL statement via the team-db CLI (Turso SQLite).
 * Only call from server-side code (createServerFn handlers or API routes).
 * Uses Bun's shell — only works in Bun runtime (server-side).
 */

export async function query(sql: string): Promise<Record<string, unknown>[]> {
  try {
    const result = await Bun.$`team-db ${sql}`.quiet();
    const text = result.text().trim();
    if (!text) return [];
    return JSON.parse(text);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    // Bun shell errors include stderr in the message
    throw new Error(`team-db error: ${msg}`);
  }
}

/**
 * Escape a string for safe SQL insertion (basic single-quote escaping).
 */
export function escapeStr(s: string): string {
  return s.replace(/'/g, "''");
}

/**
 * Generate a unique ID.
 */
export function uid(): string {
  return crypto.randomUUID();
}
