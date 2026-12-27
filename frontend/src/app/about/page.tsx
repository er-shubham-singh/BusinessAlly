import Link from "next/link";
export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-[#d7dec9] bg-[#f0f3ee] p-8 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-bold uppercase tracking-wider text-[#1d5744] dark:text-emerald-400">About BusinessAlly</p>
        <h1 className="mt-2 text-3xl font-bold text-[#0a2e24] dark:text-slate-50">
          India&apos;s executive infrastructure for founders, capital &amp; advisors
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[#445c52] dark:text-slate-300">
          BusinessAlly brings together work-email-verified businesses, privacy-protected specialist consultants,
          cohort founders (YC Alumni, BusinessAlly Innovation Alumni, WTFund), leadership co-founders,
          executive courses, and curated networking events inside one calm, high-trust workspace.
        </p>
        <div className="mt-6 flex flex-wrap gap-3 text-xs font-semibold">
          <Link href="/businesses" className="ba-btn-primary rounded-lg px-5 py-2.5">Explore Marketplace</Link>
          <Link href="/contact" className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-[#0a2e24] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">Contact Team</Link>
        </div>
      </div>
    </div>
  );
}
