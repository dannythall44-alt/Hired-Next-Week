import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { upgradeUserFn } from "~/lib/server/functions";

const STRIPE_PAYMENT_LINK = "https://buy.stripe.com/eVq28r2cn0FseFYaEaaIM01";

interface UserInfo {
  id: string;
  email: string;
  name: string;
  subscription_tier: string;
}

function getUser(): UserInfo | null {
  try {
    const u = localStorage.getItem("hnw_user");
    return u ? JSON.parse(u) : null;
  } catch {
    return null;
  }
}

function saveUser(user: UserInfo) {
  localStorage.setItem("hnw_user", JSON.stringify(user));
}

export const Route = createFileRoute("/upgrade")({ component: Upgrade });

function Upgrade() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [upgrading, setUpgrading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const u = getUser();
    if (!u) {
      window.location.href = "/login";
      return;
    }
    setUser(u);
    setLoading(false);
  }, []);

  async function handleActivatePro() {
    if (!user) return;
    setUpgrading(true);
    setMessage(null);
    try {
      const result = await upgradeUserFn({ data: { userId: user.id } });
      saveUser(result.user);
      setUser(result.user);
      setMessage({ type: "success", text: "You're now a Pro member! 🎉 Unlimited applications unlocked." });
    } catch (err: unknown) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Upgrade failed" });
    }
    setUpgrading(false);
  }

  const stripeUrl = user
    ? `${STRIPE_PAYMENT_LINK}?prefilled_email=${encodeURIComponent(user.email)}`
    : STRIPE_PAYMENT_LINK;

  if (loading) {
    return (
      <main className="flex min-h-[calc(100dvh-4rem)] items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </main>
    );
  }

  if (user?.subscription_tier === "paid") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="text-6xl mb-4">🎉</div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">You're a Pro member!</h1>
        <p className="text-lg text-gray-600 mb-8">
          Unlimited applications, priority matching, and ad-free experience — all active.
        </p>
        <a
          href="/dashboard"
          className="inline-block rounded-lg bg-indigo-600 px-8 py-3 text-base font-semibold text-white hover:bg-indigo-500 transition-colors"
        >
          Back to Dashboard
        </a>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
      <div className="text-center mb-10">
        <h1 className="text-3xl font-bold text-gray-900 sm:text-4xl">
          Upgrade to <span className="text-indigo-600">Pro</span>
        </h1>
        <p className="mt-3 text-lg text-gray-600 max-w-xl mx-auto">
          Get unlimited job applications, daily alerts, and priority matching for just $9/month.
        </p>
      </div>

      {/* Message */}
      {message && (
        <div
          className={`mb-8 rounded-xl p-4 text-sm text-center ${
            message.type === "success"
              ? "bg-green-50 border border-green-200 text-green-700"
              : "bg-red-50 border border-red-200 text-red-700"
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto mb-10">
        {/* Free tier card */}
        <div className="rounded-2xl border border-gray-200 p-8 bg-white">
          <h3 className="text-lg font-semibold text-gray-900">Free</h3>
          <p className="mt-1 text-sm text-gray-500">Current plan</p>
          <p className="mt-4">
            <span className="text-3xl font-bold text-gray-400">$0</span>
            <span className="text-gray-400">/month</span>
          </p>
          <ul className="mt-6 space-y-2 text-sm text-gray-500">
            <li className="flex items-start gap-2">
              <span className="text-gray-300">•</span> 5 applications per week
            </li>
            <li className="flex items-start gap-2">
              <span className="text-gray-300">•</span> Resume parsing & scoring
            </li>
            <li className="flex items-start gap-2">
              <span className="text-gray-300">•</span> 14-day fresh listings
            </li>
            <li className="flex items-start gap-2">
              <span className="text-gray-300">•</span> Ads shown every 4 apps
            </li>
          </ul>
        </div>

        {/* Pro tier card */}
        <div className="rounded-2xl border-2 border-indigo-600 p-8 bg-white relative ring-4 ring-indigo-50">
          <span className="absolute -top-3 right-6 rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white">
            Recommended
          </span>
          <h3 className="text-lg font-semibold text-gray-900">Pro</h3>
          <p className="mt-1 text-sm text-gray-500">For serious job seekers</p>
          <p className="mt-4">
            <span className="text-3xl font-bold text-gray-900">$9</span>
            <span className="text-gray-500">/month</span>
          </p>
          <ul className="mt-6 space-y-2 text-sm text-gray-700">
            <li className="flex items-start gap-2">
              <svg className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              <strong>Unlimited</strong> applications
            </li>
            <li className="flex items-start gap-2">
              <svg className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              Daily email alerts
            </li>
            <li className="flex items-start gap-2">
              <svg className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              Priority matching
            </li>
            <li className="flex items-start gap-2">
              <svg className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              Ad-free experience
            </li>
            <li className="flex items-start gap-2">
              <svg className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              Multiple resumes
            </li>
          </ul>
          <a
            href={stripeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 block w-full rounded-lg bg-indigo-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
          >
            Pay $9/month with Stripe →
          </a>
        </div>
      </div>

      {/* Activation section */}
      <div className="max-w-xl mx-auto rounded-2xl bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100 p-8 text-center">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          Already paid? Activate your Pro account
        </h3>
        <p className="text-sm text-gray-600 mb-6">
          After completing your Stripe payment, click below to unlock Pro features immediately.
          We'll verify your subscription and upgrade your account.
        </p>
        <button
          onClick={handleActivatePro}
          disabled={upgrading}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-8 py-3 text-base font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors"
        >
          {upgrading ? (
            <>Activating...</>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              Activate Pro
            </>
          )}
        </button>
        <p className="mt-4 text-xs text-gray-400">
          Payments processed securely by Stripe. You can cancel anytime.
        </p>
      </div>
    </main>
  );
}
