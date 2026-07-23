import { createServerFn } from "@tanstack/react-start";
import { query, uid, escapeStr } from "~/lib/db";
import type { JobData } from "~/lib/match";

// ---- Auth ----

export const signUpFn = createServerFn({ method: "POST" })
  .validator((d: { email: string; password: string; name: string }) => d)
  .handler(async ({ data }) => {
    const { email, password, name } = data;
    if (!email || !password) throw new Error("Email and password are required");
    if (password.length < 6) throw new Error("Password must be at least 6 characters");

    const existing = await query(`SELECT id FROM users WHERE email = '${escapeStr(email)}'`);
    if (existing.length > 0) throw new Error("Email already registered");

    const id = uid();
    const passwordHash = await Bun.password.hash(password, { algorithm: "bcrypt", cost: 10 });
    const now = new Date().toISOString();

    await query(
      `INSERT INTO users (id, email, password_hash, name, subscription_tier, created_at) VALUES ('${id}', '${escapeStr(email)}', '${escapeStr(passwordHash)}', '${escapeStr(name || email.split('@')[0])}', 'free', '${now}')`
    );

    const resumeId = uid();
    await query(
      `INSERT INTO resumes (id, user_id, parsed_data, experience_years, skills, title, created_at) VALUES ('${resumeId}', '${id}', '{}', 0, '[]', '', '${now}')`
    );

    return { user: { id, email, name: name || email.split("@")[0], subscription_tier: "free" } };
  });

export const logInFn = createServerFn({ method: "POST" })
  .validator((d: { email: string; password: string }) => d)
  .handler(async ({ data }) => {
    const { email, password } = data;
    if (!email || !password) throw new Error("Email and password are required");

    const rows = await query(
      `SELECT id, email, name, password_hash, subscription_tier FROM users WHERE email = '${escapeStr(email)}'`
    );
    if (rows.length === 0) throw new Error("Invalid email or password");

    const row = rows[0];
    const valid = await Bun.password.verify(password, row.password_hash as string);
    if (!valid) throw new Error("Invalid email or password");

    return {
      user: {
        id: row.id as string,
        email: row.email as string,
        name: row.name as string,
        subscription_tier: row.subscription_tier as string,
      },
    };
  });

export const getMeFn = createServerFn({ method: "GET" }).handler(async () => {
  // Server functions can access request context via getWebRequest()
  return { user: null }; // simplified — auth is handled via cookies in the actual request
});

// ---- Jobs ----

export const getJobsFn = createServerFn({ method: "GET" })
  .validator((d: { q?: string; location?: string; minExp?: number; userId?: string }) => d)
  .handler(async ({ data }) => {
    const { q = "", location = "", minExp = 0, userId } = data;

    let sql = `SELECT id, title, company, description, location, experience_required, skills, posted_date, source_url FROM jobs WHERE posted_date >= date('now', '-14 days')`;

    if (q) {
      const s = escapeStr(q);
      sql += ` AND (title LIKE '%${s}%' OR company LIKE '%${s}%' OR skills LIKE '%${s}%')`;
    }
    if (location) {
      const l = escapeStr(location);
      sql += ` AND (location LIKE '%${l}%' OR location = 'Remote')`;
    }
    if (minExp > 0) {
      sql += ` AND experience_required <= ${minExp + 3}`;
    }

    sql += ` ORDER BY posted_date DESC LIMIT 50`;

    const rows = await query(sql);
    const jobs: JobData[] = rows.map((r) => ({
      id: r.id as string,
      title: r.title as string,
      company: r.company as string,
      description: r.description as string,
      location: r.location as string,
      experience_required: r.experience_required as number,
      skills: JSON.parse((r.skills as string) || "[]"),
      posted_date: r.posted_date as string,
      source_url: r.source_url as string,
    }));

    let matches: { jobId: string; score: number; breakdown: Record<string, number> }[] = [];
    let resume = null;

    if (userId) {
      const resumeRows = await query(
        `SELECT experience_years, skills, title FROM resumes WHERE user_id = '${escapeStr(userId)}' ORDER BY created_at DESC LIMIT 1`
      );
      if (resumeRows.length > 0 && resumeRows[0].skills) {
        resume = {
          experience_years: resumeRows[0].experience_years as number,
          skills: JSON.parse((resumeRows[0].skills as string) || "[]"),
          title: resumeRows[0].title as string,
        };
        const { computeMatch } = await import("~/lib/match");
        matches = jobs.map((job) => {
          const result = computeMatch(job, resume!);
          return { jobId: job.id, score: result.score, breakdown: result.breakdown };
        });
      }
    }

    return { jobs, matches, resume };
  });

// ---- Resume ----

export const getResumeFn = createServerFn({ method: "GET" })
  .validator((d: { userId: string }) => d)
  .handler(async ({ data }) => {
    const rows = await query(
      `SELECT id, experience_years, skills, title, parsed_data, created_at FROM resumes WHERE user_id = '${escapeStr(data.userId)}' ORDER BY created_at DESC LIMIT 1`
    );
    if (rows.length === 0) return { resume: null };
    const r = rows[0];
    return {
      resume: {
        id: r.id,
        experience_years: r.experience_years,
        skills: JSON.parse((r.skills as string) || "[]"),
        title: r.title,
        parsed_data: JSON.parse((r.parsed_data as string) || "{}"),
        created_at: r.created_at,
      },
    };
  });

export const uploadResumeFn = createServerFn({ method: "POST" })
  .validator((d: { userId: string; text: string }) => d)
  .handler(async ({ data }) => {
    const { userId, text } = data;
    if (!text || text.trim().length < 10) throw new Error("Resume text is too short");

    const { parseResumeText } = await import("~/lib/resume");
    const parsed = parseResumeText(text);
    const now = new Date().toISOString();
    const resumeId = uid();

    await query(
      `INSERT INTO resumes (id, user_id, parsed_data, experience_years, skills, title, created_at) VALUES ('${resumeId}', '${escapeStr(userId)}', '${escapeStr(JSON.stringify(parsed))}', ${parsed.experience_years}, '${escapeStr(JSON.stringify(parsed.skills))}', '${escapeStr(parsed.title)}', '${now}')`
    );

    return {
      resume: {
        id: resumeId,
        experience_years: parsed.experience_years,
        skills: parsed.skills,
        title: parsed.title,
        location: parsed.location,
      },
    };
  });

// ---- Apply ----

export const applyToJobFn = createServerFn({ method: "POST" })
  .validator((d: { userId: string; jobId: string; subscriptionTier: string }) => d)
  .handler(async ({ data }) => {
    const { userId, jobId, subscriptionTier } = data;
    if (!jobId) throw new Error("Job ID is required");

    const existing = await query(
      `SELECT id FROM applications WHERE user_id = '${escapeStr(userId)}' AND job_id = '${escapeStr(jobId)}'`
    );
    if (existing.length > 0) throw new Error("Already applied to this job");

    if (subscriptionTier === "free") {
      const weekCount = await query(
        `SELECT COUNT(*) as cnt FROM applications WHERE user_id = '${escapeStr(userId)}' AND applied_at >= date('now', '-7 days')`
      );
      if ((weekCount[0]?.cnt as number) >= 5) {
        return { error: "Free tier limit reached", limitReached: true };
      }
    }

    const totalApps = await query(
      `SELECT COUNT(*) as cnt FROM applications WHERE user_id = '${escapeStr(userId)}'`
    );
    const appCount = (totalApps[0]?.cnt as number) + 1;
    const showAd = appCount % 4 === 0;

    const appId = uid();
    const now = new Date().toISOString();
    await query(
      `INSERT INTO applications (id, user_id, job_id, applied_at, ad_shown) VALUES ('${appId}', '${escapeStr(userId)}', '${escapeStr(jobId)}', '${now}', ${showAd ? 1 : 0})`
    );

    if (showAd) {
      const adId = uid();
      await query(
        `INSERT INTO ad_impressions (id, user_id, application_number, shown_at) VALUES ('${adId}', '${escapeStr(userId)}', ${appCount}, '${now}')`
      );
    }

    const jobRows = await query(
      `SELECT source_url, title, company FROM jobs WHERE id = '${escapeStr(jobId)}'`
    );

    return { success: true, applicationId: appId, showAd, appCount, job: jobRows[0] || null };
  });

// ---- Subscription ----

export const upgradeUserFn = createServerFn({ method: "POST" })
  .validator((d: { userId: string }) => d)
  .handler(async ({ data }) => {
    await query(
      `UPDATE users SET subscription_tier = 'paid' WHERE id = '${escapeStr(data.userId)}'`
    );
    // Refetch the updated user
    const rows = await query(
      `SELECT id, email, name, subscription_tier FROM users WHERE id = '${escapeStr(data.userId)}'`
    );
    if (rows.length === 0) throw new Error("User not found");
    const r = rows[0];
    return {
      user: {
        id: r.id as string,
        email: r.email as string,
        name: r.name as string,
        subscription_tier: r.subscription_tier as string,
      },
    };
  });

export const getApplicationsFn = createServerFn({ method: "GET" })
  .validator((d: { userId: string; subscriptionTier: string }) => d)
  .handler(async ({ data }) => {
    const rows = await query(
      `SELECT a.id, a.job_id, a.applied_at, a.ad_shown, j.title, j.company, j.source_url FROM applications a JOIN jobs j ON a.job_id = j.id WHERE a.user_id = '${escapeStr(data.userId)}' ORDER BY a.applied_at DESC LIMIT 50`
    );
    const weekCount = await query(
      `SELECT COUNT(*) as cnt FROM applications WHERE user_id = '${escapeStr(data.userId)}' AND applied_at >= date('now', '-7 days')`
    );
    return {
      applications: rows,
      weeklyCount: weekCount[0]?.cnt || 0,
      limit: data.subscriptionTier === "free" ? 5 : -1,
    };
  });
