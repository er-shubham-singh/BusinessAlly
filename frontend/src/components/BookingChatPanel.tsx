"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Clock, Lock, MessageCircle, Send, Video, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";

interface ChatMessage {
  _id: string;
  bookingId: string;
  senderId: string;
  senderName: string;
  senderRole: "client" | "consultant" | "admin";
  text: string;
  isRead: boolean;
  createdAt: string;
}

interface BookingMeta {
  _id: string;
  clientName: string;
  consultantName: string;
  scheduledStart: string;
  scheduledEnd?: string;
  platform: string;
  meetingStatus: string;
  meetingUrl?: string;
  canJoin?: boolean;
  chatExpiresAt: string;
  chatOpen: boolean;
  isExpired: boolean;
}

function formatTimeLeft(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 24) return `${Math.floor(hrs / 24)}d ${hrs % 24}h left`;
  if (hrs > 0) return `${hrs}h ${mins}m left`;
  if (mins > 0) return `${mins}m ${String(secs).padStart(2, "0")}s left`;
  return `${secs}s left`;
}

export function BookingChatPanel({
  bookingId,
  title,
  subtitle,
  onRead,
}: {
  bookingId: string;
  title?: string;
  subtitle?: string;
  onRead?: (bookingId: string) => void;
}) {
  const { user } = useAuth();
  const { toast, refreshUnreadConsultancy } = useUI();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [meta, setMeta] = useState<BookingMeta | null>(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const bottomRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ messages: ChatMessage[]; booking: BookingMeta }>(
        `/consultants/bookings/${bookingId}/messages`
      );
      setMessages(res.messages || []);
      setMeta(res.booking || null);
      onRead?.(bookingId);
      refreshUnreadConsultancy?.();
    } catch (err) {
      toast((err as ApiError).message || "Unable to load session chat.", "error");
    } finally {
      setLoading(false);
    }
  }, [bookingId, onRead, refreshUnreadConsultancy, toast]);

  useEffect(() => {
    load();
  }, [load]);

  // Live expiry ticker
  useEffect(() => {
    if (!meta?.chatExpiresAt) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [meta?.chatExpiresAt]);

  // Real-time Socket.IO room subscription
  useEffect(() => {
    if (!bookingId) return;
    const socket = getSocket();
    socket.emit("join_booking", bookingId);

    const onMessage = (msg: ChatMessage) => {
      if (String(msg.bookingId) !== String(bookingId)) return;
      setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
      if (user && String(msg.senderId) !== String(user._id)) {
        // Mark read silently since user is actively viewing this chat
        apiFetch(`/consultants/bookings/${bookingId}/messages`)
          .then(() => {
            onRead?.(bookingId);
            refreshUnreadConsultancy?.();
          })
          .catch(() => {});
      }
    };

    const onReadEvent = (payload: { bookingId: string; readerId: string }) => {
      if (String(payload.bookingId) !== String(bookingId)) return;
      if (user && String(payload.readerId) !== String(user._id)) {
        setMessages((prev) => prev.map((m) => ({ ...m, isRead: true })));
      }
    };

    socket.on("consultancy:message", onMessage);
    socket.on("consultancy:read", onReadEvent);
    return () => {
      socket.emit("leave_booking", bookingId);
      socket.off("consultancy:message", onMessage);
      socket.off("consultancy:read", onReadEvent);
    };
  }, [bookingId, user, onRead, refreshUnreadConsultancy]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const expiresAtMs = meta?.chatExpiresAt ? new Date(meta.chatExpiresAt).getTime() : 0;
  const msLeft = expiresAtMs ? Math.max(0, expiresAtMs - nowMs) : 0;
  const isExpired = Boolean(meta?.isExpired || (expiresAtMs > 0 && nowMs > expiresAtMs));

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || isExpired || !bookingId) return;
    setSending(true);
    try {
      const res = await apiFetch<{ message: ChatMessage }>(`/consultants/bookings/${bookingId}/messages`, {
        method: "POST",
        body: JSON.stringify({ text: clean }),
      });
      setMessages((prev) => (prev.some((m) => m._id === res.message._id) ? prev : [...prev, res.message]));
      setText("");
    } catch (err) {
      toast((err as ApiError).message || "Unable to send message.", "error");
      if ((err as ApiError).code === "CHAT_EXPIRED") load();
    } finally {
      setSending(false);
    }
  };

  if (!bookingId) {
    return (
      <div className="ba-card flex h-[440px] flex-col items-center justify-center p-6 text-center text-xs text-slate-500">
        <MessageCircle className="mb-2 h-8 w-8 text-[#1d5744] opacity-50" />
        <p className="font-semibold text-[#0a2e24] dark:text-slate-200">Select a booked session to chat</p>
        <p className="mt-1">Real-time chat stays open until 30 minutes after the session ends.</p>
      </div>
    );
  }

  return (
    <div className="ba-card flex h-[480px] flex-col overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#eef3e8] px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-[#0a2e24] dark:text-white">
            {title || meta?.consultantName || meta?.clientName || "Session Chat"}
          </p>
          <p className="truncate text-[11px] text-[#445c52] dark:text-slate-400">
            {subtitle || `${meta?.platform === "zoom" ? "Zoom" : "Google Meet"} Consultation`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {meta?.canJoin && meta?.meetingUrl && !isExpired && (
            <a
              href={meta.meetingUrl}
              target="_blank"
              rel="noreferrer"
              className="ba-btn-primary inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-[10px] font-semibold"
            >
              <Video size={11} /> Join Call
            </a>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              isExpired
                ? "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300"
                : "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
            }`}
          >
            {isExpired ? (
              <>
                <Lock size={10} /> Expired
              </>
            ) : (
              <>
                <Clock size={10} /> {msLeft > 0 ? formatTimeLeft(msLeft) : "Open"}
              </>
            )}
          </span>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#faf8f4]/70 p-4 dark:bg-[#081511]">
        {loading ? (
          <p className="py-12 text-center text-xs text-slate-400">Loading messages...</p>
        ) : messages.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-400">
            No messages yet. Say hello or share your agenda before the call!
          </p>
        ) : (
          messages.map((m) => {
            const mine = Boolean(user && String(m.senderId) === String(user._id));
            return (
              <div key={m._id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs leading-5 shadow-xs ${
                    mine
                      ? "bg-[#0a2e24] text-white dark:bg-[#1d5744]"
                      : "border border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  }`}
                >
                  {!mine && <p className="mb-0.5 text-[10px] font-bold text-[#1d5744] dark:text-[#9ee0b5]">{m.senderName}</p>}
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                </div>
                <span className="mt-0.5 px-1 text-[9px] text-slate-400">
                  {new Date(m.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                  {mine && (m.isRead ? " · Read" : " · Sent")}
                </span>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer / Expired Lock */}
      {isExpired ? (
        <div className="flex items-center justify-center gap-2 border-t border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <Lock size={13} />
          <span>Session expired 30 minutes after meeting ended. Book a new session to chat again.</span>
        </div>
      ) : (
        <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a message (real-time delivery)..."
            maxLength={2000}
            className="h-10 flex-1 rounded-xl border border-slate-200 bg-[#faf8f4] px-3.5 text-xs outline-none focus:border-[#1d5744] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="ba-btn-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold disabled:opacity-50"
          >
            <Send size={13} /> {sending ? "..." : "Send"}
          </button>
        </form>
      )}
    </div>
  );
}

export function BookingChatModal({
  bookingId,
  title,
  subtitle,
  onClose,
  onRead,
}: {
  bookingId: string | null;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onRead?: (bookingId: string) => void;
}) {
  if (!bookingId) return null;
  return (
    <div className="fixed inset-0 z-[135] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]">
      <div className="relative w-full max-w-lg">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close session chat"
          className="absolute -right-2 -top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-md hover:bg-slate-100"
        >
          <X size={15} />
        </button>
        <BookingChatPanel bookingId={bookingId} title={title} subtitle={subtitle} onRead={onRead} />
      </div>
    </div>
  );
}
