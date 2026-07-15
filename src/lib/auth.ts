import { query, uid, escapeStr } from "./db";

const JWT_SECRET = "hired-next-week-secret-2026-key-material";

export interface User {
  id: string;
  email: string;
  name: string;
  subscription_tier: "free" | "paid";
}

// ---- Password hashing ----

export async function hashPassword(password: string): Promise<string> {
  return await Bun.password.hash(password, { algorithm: "bcrypt", cost: 10 });
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return await Bun.password.verify(password, hash);
}

// ---- JWT ----

async function jwtSign(payload: Record<string, unknown>): Promise<string> {
  const encoder = new TextEncoder();
  const headerB64 = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const bodyB64 = btoa(JSON.stringify(payload));
  const data = encoder.encode(`${headerB64}.${bodyB64}`);

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(JWT_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, data);
  const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sig)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
  return `${headerB64}.${bodyB64}.${sigB64}`;
}

async function jwtVerify(token: string): Promise<Record<string, unknown> | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const encoder = new TextEncoder();
    const data = encoder.encode(`${parts[0]}.${parts[1]}`);
    const sigB64 = parts[2].replace(/-/g, "+").replace(/_/g, "/");
    const sigBytes = Uint8Array.from(atob(sigB64), (c) => c.charCodeAt(0));

    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(JWT_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const valid = await crypto.subtle.verify("HMAC", key, sigBytes, data);
    if (!valid) return null;

    return JSON.parse(atob(parts[1]));
  } catch {
    return null;
  }
}

// ---- Cookie helpers ----

export function setAuthCookie(headers: Headers, token: string): void {
  headers.append(
    "Set-Cookie",
    `hnw_token=${token}; HttpOnly; Path=/; Max-Age=604800; SameSite=Lax`
  );
}

export function clearAuthCookie(headers: Headers): void {
  headers.append(
    "Set-Cookie",
    `hnw_token=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`
  );
}

export function getCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(new RegExp(`(?:^|;)\\s*${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

// ---- Auth operations ----

export async function signUp(
  email: string,
  password: string,
  name: string
): Promise<{ user: User; token: string }> {
  const existing = await query(
    `SELECT id FROM users WHERE email = '${escapeStr(email)}'`
  );
  if (existing.length > 0) {
    throw new Error("Email already registered");
  }

  const id = uid();
  const passwordHash = await hashPassword(password);
  const now = new Date().toISOString();

  await query(
    `INSERT INTO users (id, email, password_hash, name, subscription_tier, created_at) VALUES ('${id}', '${escapeStr(email)}', '${escapeStr(passwordHash)}', '${escapeStr(name)}', 'free', '${now}')`
  );

  const user: User = { id, email, name, subscription_tier: "free" };
  const token = await jwtSign({ sub: id, email });

  // Also create an empty resume row
  const resumeId = uid();
  await query(
    `INSERT INTO resumes (id, user_id, parsed_data, experience_years, skills, title, created_at) VALUES ('${resumeId}', '${id}', '{}', 0, '[]', '', '${now}')`
  );

  return { user, token };
}

export async function logIn(
  email: string,
  password: string
): Promise<{ user: User; token: string }> {
  const rows = await query(
    `SELECT id, email, name, password_hash, subscription_tier FROM users WHERE email = '${escapeStr(email)}'`
  );
  if (rows.length === 0) {
    throw new Error("Invalid email or password");
  }

  const row = rows[0];
  const valid = await verifyPassword(password, row.password_hash as string);
  if (!valid) {
    throw new Error("Invalid email or password");
  }

  const user: User = {
    id: row.id as string,
    email: row.email as string,
    name: row.name as string,
    subscription_tier: row.subscription_tier as "free" | "paid",
  };
  const token = await jwtSign({ sub: user.id, email: user.email });
  return { user, token };
}

export async function getUserFromToken(token: string): Promise<User | null> {
  const payload = await jwtVerify(token);
  if (!payload || !payload.sub) return null;

  const rows = await query(
    `SELECT id, email, name, subscription_tier FROM users WHERE id = '${escapeStr(String(payload.sub))}'`
  );
  if (rows.length === 0) return null;

  const row = rows[0];
  return {
    id: row.id as string,
    email: row.email as string,
    name: row.name as string,
    subscription_tier: row.subscription_tier as "free" | "paid",
  };
}
