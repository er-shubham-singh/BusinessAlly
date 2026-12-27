// Zero-dependency Google Meet & Zoom Generator (matching investorBuddy)
// 1) Real Google Calendar API (hangoutsMeet) using GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / GOOGLE_REFRESH_TOKEN
// 2) Real Zoom Server-to-Server OAuth API using ZOOM_ACCOUNT_ID / ZOOM_CLIENT_ID / ZOOM_CLIENT_SECRET
// 3) Deterministic shared Jitsi room fallback so both client & consultant ALWAYS land in the exact same room.

import crypto from "crypto";

export function isGoogleMeetConfigured() {
  return Boolean(
    String(process.env.GOOGLE_CLIENT_ID || "").trim() &&
      String(process.env.GOOGLE_CLIENT_SECRET || "").trim() &&
      String(process.env.GOOGLE_REFRESH_TOKEN || "").trim()
  );
}

export function isZoomConfigured() {
  return Boolean(
    String(process.env.ZOOM_ACCOUNT_ID || "").trim() &&
      String(process.env.ZOOM_CLIENT_ID || "").trim() &&
      String(process.env.ZOOM_CLIENT_SECRET || "").trim()
  );
}

function toIcsUtc(dateObj) {
  return new Date(dateObj).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildGoogleCalendarUrl({
  title,
  details,
  startDate,
  endDate,
  attendeeEmails = [],
  locationUrl = "",
}) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title || "BusinessAlly Consultation",
    details: details || "",
  });
  if (startDate && endDate) {
    params.set("dates", `${toIcsUtc(startDate)}/${toIcsUtc(endDate)}`);
  }
  if (locationUrl) params.set("location", locationUrl);
  const validEmails = attendeeEmails.map((e) => String(e || "").trim()).filter((e) => e.includes("@"));
  if (validEmails.length) params.set("add", validEmails.join(","));
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

async function createRealGoogleMeet({ topic, description, startDate, endDate, attendeeEmails = [], requestId }) {
  const clientId = String(process.env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = String(process.env.GOOGLE_CLIENT_SECRET || "").trim();
  const refreshToken = String(process.env.GOOGLE_REFRESH_TOKEN || "").trim();
  const calendarId = String(process.env.GOOGLE_CALENDAR_ID || "primary").trim();
  if (!clientId || !clientSecret || !refreshToken || !startDate) return null;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });
    if (!tokenRes.ok) return null;
    const tokenData = await tokenRes.json();
    const accessToken = tokenData?.access_token;
    if (!accessToken) return null;

    const validAttendees = attendeeEmails
      .map((e) => String(e || "").trim())
      .filter((e) => e.includes("@"))
      .map((email) => ({ email }));

    const eventRes = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?conferenceDataVersion=1&sendUpdates=all`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary: topic || "BusinessAlly Consultation",
          description: description || "Auto-generated Google Meet session via BusinessAlly.",
          start: { dateTime: new Date(startDate).toISOString(), timeZone: "Asia/Kolkata" },
          end: { dateTime: new Date(endDate || new Date(startDate).getTime() + 3600000).toISOString(), timeZone: "Asia/Kolkata" },
          attendees: validAttendees,
          conferenceData: {
            createRequest: {
              requestId: requestId || `ba-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              conferenceSolutionKey: { type: "hangoutsMeet" },
            },
          },
        }),
      }
    );
    if (!eventRes.ok) return null;
    const ev = await eventRes.json();
    const meetLink =
      ev?.hangoutLink ||
      (ev?.conferenceData?.entryPoints || []).find((ep) => ep.entryPointType === "video")?.uri ||
      "";
    if (!meetLink) return null;
    return {
      meetingUrl: meetLink,
      calendarEventUrl: ev?.htmlLink || "",
    };
  } catch {
    return null;
  }
}

async function createRealZoomMeeting({ topic, startDate, durationMinutes = 60 }) {
  const accountId = String(process.env.ZOOM_ACCOUNT_ID || "").trim();
  const clientId = String(process.env.ZOOM_CLIENT_ID || "").trim();
  const clientSecret = String(process.env.ZOOM_CLIENT_SECRET || "").trim();
  if (!accountId || !clientId || !clientSecret) return null;

  try {
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const tokenRes = await fetch(
      `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(accountId)}`,
      { method: "POST", headers: { Authorization: `Basic ${basic}` } }
    );
    if (!tokenRes.ok) return null;
    const tokenData = await tokenRes.json();
    const accessToken = tokenData?.access_token;
    if (!accessToken) return null;

    const meetRes = await fetch("https://api.zoom.us/v2/users/me/meetings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        topic: topic || "BusinessAlly Consultation",
        type: 2,
        start_time: new Date(startDate || Date.now()).toISOString(),
        duration: Math.max(30, Number(durationMinutes || 60)),
        timezone: "Asia/Kolkata",
        settings: { join_before_host: true, waiting_room: false },
      }),
    });
    if (!meetRes.ok) return null;
    const meet = await meetRes.json();
    return meet?.join_url || null;
  } catch {
    return null;
  }
}

export async function generateConsultationMeeting({
  platform = "google_meet",
  consultantName = "Consultant",
  consultantEmail = "",
  clientName = "Client",
  clientEmail = "",
  startDate,
  endDate,
  bookingId = "",
}) {
  const safePlatform = platform === "zoom" ? "zoom" : "google_meet";
  const shortId = crypto
    .createHash("sha256")
    .update(`${bookingId}-${startDate ? new Date(startDate).toISOString() : ""}`)
    .digest("hex")
    .slice(0, 10);

  const topic = `Consultation: ${consultantName} × ${clientName}`;
  const attendeeEmails = [consultantEmail, clientEmail].filter(Boolean);
  const start = startDate ? new Date(startDate) : new Date();
  const end = endDate ? new Date(endDate) : new Date(start.getTime() + 60 * 60 * 1000);
  const durationMinutes = Math.max(30, Math.round((end.getTime() - start.getTime()) / 60000));

  let meetingUrl = "";
  let nativeCalendarUrl = "";
  let meetingProviderNote = "";

  if (safePlatform === "zoom") {
    const realZoom = await createRealZoomMeeting({ topic, startDate: start, durationMinutes });
    if (realZoom) {
      meetingUrl = realZoom;
      meetingProviderNote = "Auto-generated native Zoom meeting — shared with both sides.";
    } else {
      meetingUrl = `https://meet.jit.si/BusinessAlly-Zoom-${shortId}`;
      meetingProviderNote = "Shared instant video room (same link for both sides). Add ZOOM_* keys for native Zoom links.";
    }
  } else {
    const realGoogle = await createRealGoogleMeet({
      topic,
      description: `BusinessAlly Google Meet Consultation\nConsultant: ${consultantName}\nClient: ${clientName}`,
      startDate: start,
      endDate: end,
      attendeeEmails,
      requestId: `ba-${shortId}`,
    });
    if (realGoogle?.meetingUrl) {
      meetingUrl = realGoogle.meetingUrl;
      nativeCalendarUrl = realGoogle.calendarEventUrl || "";
      meetingProviderNote = "Auto-generated native Google Meet link — invite sent to both emails.";
    } else {
      meetingUrl = `https://meet.jit.si/BusinessAlly-Meet-${shortId}`;
      meetingProviderNote = "Shared instant video room (same link for both sides). Verify GOOGLE_* OAuth keys for native Google Meet.";
    }
  }

  const calendarUrl =
    nativeCalendarUrl ||
    buildGoogleCalendarUrl({
      title: topic,
      details: `BusinessAlly ${safePlatform === "zoom" ? "Zoom" : "Google Meet"} Consultation\nConsultant: ${consultantName}\nClient: ${clientName}\nJoin Link: ${meetingUrl}`,
      startDate: start,
      endDate: end,
      attendeeEmails,
      locationUrl: meetingUrl,
    });

  return {
    meetingPlatform: safePlatform,
    meetingUrl,
    calendarUrl,
    meetingProviderNote,
  };
}
