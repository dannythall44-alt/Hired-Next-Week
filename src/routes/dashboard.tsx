import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useCallback } from "react";
import { getJobsFn, applyToJobFn, getApplicationsFn } from "~/lib/server/functions";

interface UserInfo { id: string; email: string; name: string; subscription_tier: string }
interface Job { id: string; title: string; company: string; description: string; location: string; experience_required: number; skills: string[]; posted_date: string; source_url: string }
interface Match { jobId: string; score: number; breakdown: Record<string, number> }

function getUser(): UserInfo | null {
  try { const u = localStorage.getItem("hnw_user"); return u ? JSON.parse(u) : null; } catch { return null; }
}

export const Route = createFileRoute("/dashboard")({ component: Dashboard });

function Dashboard() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState<string | null>(null);
  const [showAd, setShowAd] = useState(false);
  const [search, setSearch] = useState("");
  const [locFilter, setLocFilter] = useState("");
  const [weeklyCount, setWeeklyCount] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    const u = getUser();
    if (!u) { window.location.href = "/login"; return; }
    setUser(u);
  }, []);

  const fetchJobs = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getJobsFn({ data: { q: search, location: locFilter, userId: user.id } });
      setJobs(data.jobs);
      setMatches(data.matches || []);
    } catch { /* ignore */ }
    setLoading(false);
  }, [user, search, locFilter]);

  useEffect(() => { if (user) fetchJobs(); }, [user, fetchJobs]);

  useEffect(() => {
    if (!user) return;
    getApplicationsFn({ data: { userId: user.id, subscriptionTier: user.subscription_tier } }).then((d) => setWeeklyCount(d.weeklyCount || 0)).catch(() => {});
  }, [user]);

  function getMatch(jobId: string) { return matches.find((m) => m.jobId === jobId); }

  async function handleApply(jobId: string) {
    if (!user) return;
    setApplying(jobId); setError("");
    try {
      const data = await applyToJobFn({ data: { userId: user.id, jobId, subscriptionTier: user.subscription_tier } });
      if (data.limitReached) { setError("Free tier limit: 5 applications/week. Upgrade to Pro for unlimited."); setApplying(null); return; }
      setWeeklyCount(data.appCount);
      if (data.showAd) setShowAd(true);
      else if (data.job?.source_url) window.open(data.job.source_url, "_blank");
    } catch (err: unknown) { setError(err instanceof Error ? err.message : "Failed"); }
    setApplying(null);
  }

  function scoreColor(s: number) {
    if (s >= 80) return "text-green-600 bg-green-50 border-green-200";
    if (s >= 60) return "text-amber-600 bg-amber-50 border-amber-200";
    return "text-gray-500 bg-gray-50 border-gray-200";
  }

  const atLimit = user?.subscription_tier === "free" && weeklyCount >= 5;

  if (!user) return <main className="flex min-h-[calc(100dvh-4rem)] items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></main>;

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Jobs hiring right now</h1>
        <p className="mt-1 text-sm text-gray-600">{jobs.length} fresh listings from the last 14 days</p>
        {user.subscription_tier === "free" && (
          <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-sm text-indigo-700">
            <span>{weeklyCount}/5 applications this week</span>
            {atLimit && <a href="/upgrade" className="font-semibold underline">Upgrade to Pro</a>}
          </div>
        )}
      </div>
      {error && <div className="mb-6 rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700 flex justify-between"><span>{error}</span><button onClick={() => setError("")} className="text-red-400 hover:text-red-600">&times;</button></div>}
      <div className="mb-6 flex flex-wrap gap-3">
        <input type="text" placeholder="Search jobs or skills..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && fetchJobs()} className="flex-1 min-w-[200px] rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none" />
        <input type="text" placeholder="Location..." value={locFilter} onChange={(e) => setLocFilter(e.target.value)} onKeyDown={(e) => e.key === "Enter" && fetchJobs()} className="w-40 rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none" />
        <button onClick={fetchJobs} className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors">Search</button>
      </div>
      {loading ? (
        <div className="space-y-4">{[...Array(5)].map((_, i) => <div key={i} className="bg-white rounded-xl border border-gray-200 p-6 animate-pulse"><div className="h-5 bg-gray-200 rounded w-1/3 mb-2" /><div className="h-4 bg-gray-100 rounded w-1/4 mb-3" /><div className="h-4 bg-gray-100 rounded w-2/3" /></div>)}</div>
      ) : jobs.length === 0 ? (
        <div className="text-center py-16"><h3 className="text-lg font-medium text-gray-900">No jobs found</h3><p className="mt-1 text-sm text-gray-500">Try adjusting your search or check back tomorrow.</p></div>
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => {
            const match = getMatch(job.id);
            const daysAgo = Math.floor((Date.now() - new Date(job.posted_date).getTime()) / 86400000);
            return (
              <div key={job.id} className="bg-white rounded-xl border border-gray-200 p-6 hover:border-indigo-200 hover:shadow-sm transition-all">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <h2 className="text-lg font-semibold text-gray-900 truncate">{job.title}</h2>
                      {match && <span className={`flex-shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${scoreColor(match.score)}`}>{match.score}% match</span>}
                    </div>
                    <p className="text-sm text-gray-600">{job.company} &middot; {job.location}{job.experience_required > 0 && <> &middot; {job.experience_required}+ years</>}</p>
                    {match && <div className="mt-2 flex flex-wrap gap-2"><span className="text-xs text-gray-500 bg-gray-100 rounded px-2 py-0.5">Skills: {match.breakdown.skillsScore}%</span><span className="text-xs text-gray-500 bg-gray-100 rounded px-2 py-0.5">Exp: {match.breakdown.experienceScore}%</span><span className="text-xs text-gray-500 bg-gray-100 rounded px-2 py-0.5">Title: {match.breakdown.titleScore}%</span></div>}
                    <p className="mt-3 text-sm text-gray-600 line-clamp-2">{job.description}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">{job.skills.slice(0, 5).map((s) => <span key={s} className="inline-flex items-center rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">{s}</span>)}{job.skills.length > 5 && <span className="text-xs text-gray-400">+{job.skills.length - 5}</span>}</div>
                  </div>
                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <span className="text-xs text-gray-400">{daysAgo === 0 ? "Today" : `${daysAgo}d ago`}</span>
                    <button onClick={() => handleApply(job.id)} disabled={applying === job.id || atLimit} className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors whitespace-nowrap">{applying === job.id ? "..." : "Apply"}</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {showAd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8 text-center">
            <div className="text-5xl mb-4">📢</div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Quick message from our sponsor</h3>
            <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl p-6 mb-6 border border-indigo-100">
              <p className="text-sm font-semibold text-indigo-700 mb-1">Upgrade to Hired Next Week Pro</p>
              <p className="text-sm text-gray-600">Get unlimited applications, daily alerts, and priority matching — $9/month.</p>
              <a href="/upgrade" className="mt-3 inline-block rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors">Upgrade Now</a>
            </div>
            <button onClick={() => setShowAd(false)} className="text-sm text-gray-500 hover:text-gray-700">Continue &rarr;</button>
          </div>
        </div>
      )}
    </main>
  );
}
