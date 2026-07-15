import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, type FormEvent } from "react";
import { getResumeFn, uploadResumeFn } from "~/lib/server/functions";

interface ResumeData { id: string; experience_years: number; skills: string[]; title: string; location?: string }

function getUser(): { id: string } | null {
  try { const u = localStorage.getItem("hnw_user"); return u ? JSON.parse(u) : null; } catch { return null; }
}

export const Route = createFileRoute("/upload-resume")({ component: UploadResume });

function UploadResume() {
  const [user, setUser] = useState<{ id: string; name: string } | null>(null);
  const [resume, setResume] = useState<ResumeData | null>(null);
  const [textInput, setTextInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const u = getUser();
    if (!u) { window.location.href = "/login"; return; }
    setUser({ id: u.id, name: "" });
    getResumeFn({ data: { userId: u.id } }).then((d) => { if (d.resume) setResume(d.resume); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  async function handleTextSubmit(e: FormEvent) {
    e.preventDefault();
    if (!textInput.trim() || textInput.trim().length < 10) { setMessage({ type: "error", text: "Please paste at least 10 characters." }); return; }
    if (!user) return;
    setUploading(true); setMessage(null);
    try {
      const data = await uploadResumeFn({ data: { userId: user.id, text: textInput } });
      setResume(data.resume);
      setMessage({ type: "success", text: "Resume parsed successfully!" });
    } catch (err: unknown) { setMessage({ type: "error", text: err instanceof Error ? err.message : "Failed" }); }
    setUploading(false);
  }

  if (loading) return <main className="flex min-h-[calc(100dvh-4rem)] items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></main>;

  return (
    <main className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Upload Your Resume</h1>
      <p className="text-sm text-gray-600 mb-8">We'll parse your resume to extract experience, skills, and job title for better matching.</p>

      {resume && (
        <div className="mb-8 rounded-xl bg-green-50 border border-green-200 p-6">
          <h2 className="font-semibold text-green-900 mb-3">Your Profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div><span className="text-green-700 font-medium">Title:</span> <span className="text-green-800">{resume.title || "Not detected"}</span></div>
            <div><span className="text-green-700 font-medium">Experience:</span> <span className="text-green-800">{resume.experience_years} years</span></div>
            {resume.location && <div><span className="text-green-700 font-medium">Location:</span> <span className="text-green-800">{resume.location}</span></div>}
          </div>
          {resume.skills.length > 0 && <div className="mt-3"><span className="text-sm font-medium text-green-700">Skills:</span><div className="flex flex-wrap gap-1.5 mt-1.5">{resume.skills.map((s) => <span key={s} className="inline-flex items-center rounded-md bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">{s}</span>)}</div></div>}
        </div>
      )}

      {message && <div className={`mb-6 rounded-lg p-4 text-sm ${message.type === "success" ? "bg-green-50 border border-green-200 text-green-700" : "bg-red-50 border border-red-200 text-red-700"}`}>{message.text}</div>}

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="font-semibold text-gray-900 mb-1">Paste your resume text</h3>
        <p className="text-sm text-gray-500 mb-4">Copy and paste your resume contents below.</p>
        <form onSubmit={handleTextSubmit}>
          <textarea value={textInput} onChange={(e) => setTextInput(e.target.value)} placeholder="Paste your resume here..." rows={10} className="block w-full rounded-lg border border-gray-300 px-4 py-3 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none resize-y font-mono" />
          <button type="submit" disabled={uploading} className="mt-4 rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors">{uploading ? "Parsing..." : "Parse Resume"}</button>
        </form>
      </div>
    </main>
  );
}
