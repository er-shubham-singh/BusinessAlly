import { env } from "../config/env.js";
import { signUnsubscribeToken } from "./hmac.js";

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildEnterpriseEmail({
  toEmail,
  badge = "BusinessAlly Notification",
  heading,
  intro,
  details = [],
  ctaText,
  ctaUrl,
  footnote,
  unsubscribeCategory = "all",
}) {
  const safeSite = env.publicSiteUrl;
  const resolvedCtaUrl = ctaUrl
    ? ctaUrl.startsWith("http")
      ? ctaUrl
      : `${safeSite}${ctaUrl.startsWith("/") ? "" : "/"}${ctaUrl}`
    : safeSite;
  const unsubToken = signUnsubscribeToken(toEmail || "user@businessally.in", unsubscribeCategory);
  const unsubUrl = `${safeSite}/unsubscribe?token=${encodeURIComponent(unsubToken)}`;

  const detailsRows = details
    .filter((d) => d && d.label)
    .map(
      (d) => `
      <tr>
        <td style="padding:10px 14px;border-bottom:1px solid #eaeeea;color:#445c52;font-size:13px;font-weight:600;width:38%;vertical-align:top;">${escapeHtml(d.label)}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #eaeeea;color:#0a2e24;font-size:13px;vertical-align:top;">${escapeHtml(d.value ?? "—")}</td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0a2e24;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6f4;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-top:3px solid #0a2e24;border-radius:8px;overflow:hidden;">
          <tr>
            <td style="padding:22px 28px;border-bottom:1px solid #eaeeea;">
              <span style="font-size:19px;font-weight:700;letter-spacing:-0.02em;color:#0a2e24;">BusinessAlly</span>
              <span style="display:inline-block;margin-left:10px;padding:3px 9px;background:#f2f6f0;color:#1d5744;border:1px solid #dce4c9;border-radius:999px;font-size:11px;font-weight:600;vertical-align:middle;">${escapeHtml(badge)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;color:#0a2e24;font-weight:700;">${escapeHtml(heading)}</h1>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#334155;">${escapeHtml(intro)}</p>
              ${
                detailsRows
                  ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;border:1px solid #eaeeea;border-radius:6px;border-collapse:collapse;background:#fafbfa;">${detailsRows}</table>`
                  : ""
              }
              ${
                ctaText
                  ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 14px;">
                      <tr>
                        <td style="border-radius:6px;background:#0a2e24;">
                          <a href="${resolvedCtaUrl}" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${escapeHtml(ctaText)}</a>
                        </td>
                      </tr>
                    </table>
                    <p style="margin:0 0 18px;font-size:12px;color:#64748b;word-break:break-all;">Or open this link: <a href="${resolvedCtaUrl}" style="color:#1d5744;">${resolvedCtaUrl}</a></p>`
                  : ""
              }
              ${footnote ? `<p style="margin:12px 0 0;font-size:12px;line-height:1.5;color:#64748b;">${escapeHtml(footnote)}</p>` : ""}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background:#eef1e8;border-top:1px solid #d7dec9;font-size:11px;line-height:1.6;color:#445c52;">
              <strong>BusinessAlly</strong> · India's Business, Capital, Consultancy & Growth Platform<br />
              <a href="${safeSite}" style="color:#0a2e24;text-decoration:none;">${safeSite}</a> ·
              <a href="${unsubUrl}" style="color:#1d5744;text-decoration:underline;">Unsubscribe</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = [
    "BusinessAlly",
    "============",
    heading,
    "",
    intro,
    "",
    ...details.map((d) => `${d.label}: ${d.value ?? "—"}`),
    "",
    ctaText ? `${ctaText}: ${resolvedCtaUrl}` : "",
    footnote || "",
    "",
    `Unsubscribe: ${unsubUrl}`,
  ].filter((l) => l !== undefined);

  return { html, text: textLines.join("\n"), unsubUrl };
}
