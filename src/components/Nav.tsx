import { useState, useEffect } from "react";

interface UserInfo { id: string; email: string; name: string; subscription_tier: string }

export default function Nav() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const u = localStorage.getItem("hnw_user");
      if (u) setUser(JSON.parse(u));
    } catch {}
    setMounted(true);
  }, []);

  return (
    <nav className="border-b border-gray-200 bg-white sticky top-0 z-50">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <a href="/" className="flex items-center gap-2 font-bold text-xl text-indigo-600">
            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            Hired Next Week
          </a>
          <div className="flex items-center gap-4">
            {!mounted ? null : user ? (
              <>
                <a href="/dashboard" className="text-sm font-medium text-gray-700 hover:text-indigo-600 transition-colors">Dashboard</a>
                <a href="/upload-resume" className="text-sm font-medium text-gray-700 hover:text-indigo-600 transition-colors">Upload Resume</a>
                <span className="text-sm text-gray-500">
                  {user.name}
                  {user.subscription_tier === "paid" && <span className="ml-1.5 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Pro</span>}
                </span>
                <button onClick={() => { localStorage.removeItem("hnw_user"); window.location.href = "/"; }} className="text-sm text-gray-400 hover:text-red-500 transition-colors">Log out</button>
              </>
            ) : (
              <>
                <a href="/login" className="text-sm font-medium text-gray-700 hover:text-indigo-600 transition-colors">Log in</a>
                <a href="/signup" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors">Sign up</a>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
