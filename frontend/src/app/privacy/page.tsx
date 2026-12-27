export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
      <h1 className="text-2xl font-bold text-[#0a2e24] dark:text-slate-50">Privacy Policy</h1>
      <p className="mt-4">BusinessAlly protects member contact details server-side. Consultant phone numbers, emails, WhatsApp, and meeting URLs remain masked until a paid session booking is confirmed. Every transactional email includes an HMAC-signed one-click unsubscribe preference link.</p>
    </div>
  );
}
