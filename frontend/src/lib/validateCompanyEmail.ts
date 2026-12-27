const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "gamil.com", "gmial.com", "gmai.com", "gmaill.com",
  "gmail.co", "gmail.in", "yahoo.com", "yahoo.in", "yahoo.co.in", "yahoo.co.uk",
  "ymail.com", "rocketmail.com", "outlook.com", "outlook.in", "hotmail.com",
  "hotmail.co.in", "hotmail.co.uk", "live.com", "live.in", "msn.com", "icloud.com",
  "me.com", "mac.com", "proton.me", "protonmail.com", "pm.me", "aol.com",
  "rediffmail.com", "rediff.com", "zoho.com", "zohomail.com", "zohomail.in",
  "gmx.com", "gmx.net", "yandex.com", "yandex.ru", "mail.com", "fastmail.com",
  "tutanota.com", "tutamail.com", "inbox.com", "sify.com", "indiatimes.com",
  "mailinator.com", "guerrillamail.com", "tempmail.com", "temp-mail.org",
  "10minutemail.com", "yopmail.com", "trashmail.com", "sharklasers.com",
  "getnada.com", "dispostable.com", "throwawaymail.com", "fakeinbox.com", "maildrop.cc",
]);

const FREE_PREFIXES = [
  "yahoo.", "outlook.", "hotmail.", "live.", "zohomail.", "yandex.", "gmx.", "mailinator.", "tempmail.",
];

export function validateCompanyEmail(email: string): { valid: boolean; reason?: string } {
  const value = String(email || "").trim().toLowerCase();
  if (!value || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
    return { valid: false, reason: "Please enter a valid work email address." };
  }
  const domain = value.split("@")[1];
  if (FREE_EMAIL_DOMAINS.has(domain) || FREE_PREFIXES.some((p) => domain.startsWith(p))) {
    return {
      valid: false,
      reason:
        "New business accounts and listings require an official company email (e.g., you@yourcompany.com). Personal domains like Gmail, Yahoo, Outlook, Rediffmail, or Zoho personal are not accepted. Custom domains on Google Workspace or Zoho Mail are allowed.",
    };
  }
  return { valid: true };
}
