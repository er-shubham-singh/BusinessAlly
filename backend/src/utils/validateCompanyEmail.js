const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "gamil.com",
  "gmial.com",
  "gmai.com",
  "gmaill.com",
  "gmail.co",
  "gmail.in",
  "yahoo.com",
  "yahoo.in",
  "yahoo.co.in",
  "yahoo.co.uk",
  "ymail.com",
  "rocketmail.com",
  "outlook.com",
  "outlook.in",
  "hotmail.com",
  "hotmail.co.in",
  "hotmail.co.uk",
  "live.com",
  "live.in",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "aol.com",
  "rediffmail.com",
  "rediff.com",
  "zoho.com",
  "zohomail.com",
  "zohomail.in",
  "gmx.com",
  "gmx.net",
  "yandex.com",
  "yandex.ru",
  "mail.com",
  "fastmail.com",
  "tutanota.com",
  "tutamail.com",
  "inbox.com",
  "sify.com",
  "indiatimes.com",
  // disposable domains
  "mailinator.com",
  "guerrillamail.com",
  "tempmail.com",
  "temp-mail.org",
  "10minutemail.com",
  "yopmail.com",
  "trashmail.com",
  "sharklasers.com",
  "getnada.com",
  "dispostable.com",
  "throwawaymail.com",
  "fakeinbox.com",
  "maildrop.cc",
]);

const FREE_DOMAIN_PREFIXES = [
  "yahoo.",
  "outlook.",
  "hotmail.",
  "live.",
  "zohomail.",
  "yandex.",
  "gmx.",
  "mailinator.",
  "tempmail.",
];

export function normalizeDomain(input = "") {
  if (!input) return "";
  try {
    let cleaned = String(input).trim().toLowerCase();
    if (!cleaned.includes("://")) cleaned = `https://${cleaned}`;
    const u = new URL(cleaned);
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return String(input)
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0];
  }
}

export function validateCompanyEmail(email) {
  const value = String(email || "").trim().toLowerCase();
  if (!value || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
    return { valid: false, reason: "Please enter a valid work email address." };
  }
  const domain = value.split("@")[1];
  if (
    FREE_EMAIL_DOMAINS.has(domain) ||
    FREE_DOMAIN_PREFIXES.some((prefix) => domain.startsWith(prefix))
  ) {
    return {
      valid: false,
      reason:
        "Please use your official company/work email address. Personal domains (Gmail, Yahoo, Outlook, Rediffmail, Zoho personal, disposable emails, etc.) are not accepted for new business accounts or submissions. Custom domains hosted on Google Workspace or Zoho Mail are allowed.",
    };
  }
  return { valid: true, domain };
}
