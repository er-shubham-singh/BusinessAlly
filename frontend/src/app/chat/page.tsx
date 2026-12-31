"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Coins,
  Lock,
  Mail,
  MessageCircle,
  Search,
  Send,
  Users,
  Zap,
} from "lucide-react";
import { PanelShell, type PanelNavLink } from "@/components/PanelShell";
import { apiFetch, ApiError } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { getInitials, getPanelPathForRole } from "@/lib/format";
import { BrandLoader } from "@/components/SharedBits";
import { useKeyboardViewport } from "@/hooks/useKeyboardViewport";

interface Conversation {
  _id: string;
  contextType: string;
  contextId?: string;
  contextTitle: string;
  lastMessageText: string;
  lastMessageAt: string;
  unreadCount: number;
  otherParticipant: { _id: string; name: string; email?: string; role: string; companyName?: string };
}

interface ChatMsg {
  _id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
}

function ChatContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const initialConvId = sp.get("c") || "";
  const initialDraft = sp.get("draft") || "";
  const { user, loading: authLoading } = useAuth();
  const { toast, openLowCreditModal } = useUI();

  const [convs, setConvs] = useState<Conversation[]>([]);
  const [threadSearch, setThreadSearch] = useState("");
  const [threadFilter, setThreadFilter] = useState<"all" | "mail" | "chat">("all");
  const [activeId, setActiveId] = useState(initialConvId);
  const [showMobileChat, setShowMobileChat] = useState(Boolean(initialConvId));
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState(initialDraft);
  const [sending, setSending] = useState(false);
  const [unlockInfo, setUnlockInfo] = useState({ chatUnlocked: true, tierLabel: "Entry Tier", creditCost: 2 });
  const bottomRef = useRef<HTMLDivElement>(null);
  const { keyboardOffset } = useKeyboardViewport();

  const loadConvs = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch<{ items: Conversation[] }>("/chat/conversations");
      setConvs(data.items || []);
      if (!activeId && data.items?.[0]) setActiveId(data.items[0]._id);
    } catch {
      // ignore
    }
  }, [user, activeId]);

  useEffect(() => {
    loadConvs();
  }, [loadConvs]);

  const activeConv = convs.find((c) => c._id === activeId);

  useEffect(() => {
    if (!activeConv || !user) return;
    apiFetch<{ data: typeof unlockInfo }>(
      `/chat/unlock-status?recipientType=${encodeURIComponent(activeConv.contextType || "user")}&recipientId=${encodeURIComponent(activeConv.otherParticipant?._id || "")}&contextId=${encodeURIComponent(activeConv.contextId || "")}`
    )
      .then((d) => {
        if (d?.data) setUnlockInfo(d.data);
      })
      .catch(() => {});
  }, [activeConv?._id, user]);

  useEffect(() => {
    if (!activeId || !user) return;
    apiFetch<{ messages: ChatMsg[] }>(`/chat/conversations/${activeId}/messages`)
      .then((d) => setMessages(d.messages || []))
      .catch((err) => {
        if ((err as ApiError)?.status === 404) {
          setActiveId("");
          setMessages([]);
          setShowMobileChat(false);
          router.replace("/chat");
        }
      });

    const socket = getSocket();
    socket.emit("join_conversation", activeId);
    const onMsg = (msg: ChatMsg) => {
      if (String(msg.conversationId) === String(activeId)) {
        setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
      }
      loadConvs();
    };
    socket.on("chat:message", onMsg);
    return () => {
      socket.emit("leave_conversation", activeId);
      socket.off("chat:message", onMsg);
    };
  }, [activeId, user, loadConvs]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !draft.trim()) return;
    setSending(true);
    try {
      const res = await apiFetch<{ message: ChatMsg }>(`/chat/conversations/${activeId}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: draft }),
      });
      setMessages((prev) => (prev.some((m) => m._id === res.message._id) ? prev : [...prev, res.message]));
      setDraft("");
      loadConvs();
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.code === "LOW_CREDITS") {
        openLowCreditModal({ message: apiErr.message });
      } else {
        toast(apiErr.message || "Failed to send message.", "error");
      }
    } finally {
      setSending(false);
    }
  };

  const filteredConvs = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    return convs.filter((c) => {
      const hasEmail = Boolean(c.otherParticipant?.email);
      if (threadFilter === "mail" && !hasEmail) return false;
      if (threadFilter === "chat" && hasEmail) return false;
      if (!q) return true;
      return `${c.otherParticipant?.name || ""} ${c.contextTitle || ""} ${c.lastMessageText || ""}`.toLowerCase().includes(q);
    });
  }, [convs, threadSearch, threadFilter]);

  if (authLoading) return <BrandLoader />;
  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf8f4] px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg">
          <MessageCircle size={32} className="mx-auto text-[#1d5744]" />
          <h1 className="mt-4 text-2xl font-bold text-slate-950">PairWork Chat</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Sign in to message verified businesses, founders, co-founders, and consultants in real time.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <Link href="/login?next=/chat" className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-xl text-xs font-semibold text-white">Log in →</Link>
            <Link href="/register?next=/chat" className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800">Create Account</Link>
          </div>
        </div>
      </main>
    );
  }

  const isAdmin = user.role === "admin";
  const creditsHref = `${getPanelPathForRole(user.role)}/credits`;
  const chatLocked = !isAdmin && !unlockInfo.chatUnlocked && user.credits < unlockInfo.creditCost;

  const chatNav: PanelNavLink[] = [
    { label: "Messages / Chat", href: "/chat", icon: MessageCircle },
    { label: "Credits & Pricing", href: creditsHref, icon: Coins },
    { label: "Explore Businesses", href: "/businesses", icon: Briefcase },
    { label: "Explore Consultants", href: "/consultancy", icon: Briefcase },
    { label: "Explore Founders", href: "/founders", icon: Users },
    { label: "Find My Co-Founder", href: "/co-founders", icon: Users },
  ];

  return (
    <PanelShell title="Chat" subtitle="Real-time messaging · Email mirrored" links={chatNav}>
      <div className="grid h-[calc(100dvh-7.5rem)] min-h-[520px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-[300px_1fr]">
        {/* Left: Conversation List */}
        <div className={`flex min-h-0 flex-col border-r border-slate-200 bg-white ${showMobileChat ? "hidden md:flex" : "flex"}`}>
          <div className="border-b border-slate-100 p-3">
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <p className="text-sm font-bold text-slate-950">Chats ({convs.length})</p>
              <Link href={creditsHref} className="inline-flex h-6 items-center gap-1 rounded-full bg-emerald-50 px-2 text-[10px] font-bold text-[#124034] hover:bg-emerald-100">
                <Zap size={10} /> {user.credits} cr
              </Link>
            </div>
            <div className="ia-console-search flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5">
              <Search size={13} className="text-slate-400" />
              <input
                value={threadSearch}
                onChange={(e) => setThreadSearch(e.target.value)}
                placeholder="Search conversations..."
                className="min-w-0 flex-1 bg-transparent text-xs outline-none"
              />
            </div>
            <div className="mt-2 flex gap-1">
              {[
                ["all", "All"],
                ["mail", "Mail & Chat"],
                ["chat", "Chat Only"],
              ].map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setThreadFilter(val as typeof threadFilter)}
                  className={`h-6 flex-1 rounded-full border text-[10px] font-semibold transition ${
                    threadFilter === val ? "border-[#0a2e24] bg-[#0a2e24] text-white" : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
            {filteredConvs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No chats yet. Click Chat on any verified business, founder, or consultant to start messaging.
              </div>
            ) : (
              filteredConvs.map((c) => {
                const selected = c._id === activeId;
                return (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() => {
                      setActiveId(c._id);
                      setShowMobileChat(true);
                    }}
                    className={`flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition ${selected ? "bg-[#eef1e8]" : "hover:bg-slate-50"}`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0a2e24] text-xs font-bold text-white">
                      {getInitials(c.otherParticipant?.name || "BA")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="truncate text-xs font-bold text-slate-950">{c.otherParticipant?.name || "Member"}</p>
                        {c.unreadCount > 0 && (
                          <span className="rounded-full bg-[#0a2e24] px-1.5 py-0.5 text-[9px] font-bold text-[#dce4c9]">{c.unreadCount}</span>
                        )}
                      </div>
                      <p className="truncate text-[10px] font-medium capitalize text-[#1d5744]">{c.otherParticipant?.role}</p>
                      <p className="truncate text-[11px] text-slate-500">{c.lastMessageText || c.contextTitle}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Thread */}
        <div className={`flex min-h-0 flex-col bg-[#faf8f4]/70 ${showMobileChat ? "flex" : "hidden md:flex"}`}>
          {!activeConv ? (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <MessageCircle size={32} className="text-slate-300" />
              <h2 className="mt-3 text-base font-bold text-slate-900">Select a conversation</h2>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Messages are delivered live via Socket.IO and automatically mirrored to the recipient&apos;s email inbox.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowMobileChat(false)}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden"
                    aria-label="Back to chats"
                  >
                    <ArrowLeft size={16} />
                  </button>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0a2e24] text-xs font-bold text-white">
                    {getInitials(activeConv.otherParticipant?.name || "BA")}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-950">{activeConv.otherParticipant?.name}</p>
                    <p className="truncate text-[11px] capitalize text-slate-500">
                      {activeConv.otherParticipant?.role} ·{" "}
                      {isAdmin
                        ? "Admin (Free)"
                        : unlockInfo.chatUnlocked
                          ? "Unlocked · Free unlimited chat"
                          : `${unlockInfo.tierLabel} · ${unlockInfo.creditCost} cr once`}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-[#124034]">
                  <Mail size={11} /> Email Mirror On
                </span>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                {messages.map((m) => {
                  const mine = String(m.senderId) === String(user._id);
                  return (
                    <div key={m._id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs shadow-xs ${mine ? "rounded-br-sm bg-[#0a2e24] text-white" : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"}`}>
                        <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                        <p className={`mt-1 text-right text-[9px] ${mine ? "text-white/65" : "text-slate-400"}`}>
                          {new Date(m.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              {chatLocked ? (
                <div className="border-t border-amber-200 bg-amber-50 p-4 text-center">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                    <Lock size={13} /> Chat Locked — Low Credits ({user.credits} left)
                  </p>
                  <button type="button" onClick={() => router.push(creditsHref)} className="vuronix-gradient-btn mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white">
                    <Zap size={13} /> Add Credits Now
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={sendMessage}
                  style={keyboardOffset > 0 ? { paddingBottom: `${keyboardOffset + 12}px` } : undefined}
                  className="sticky bottom-0 flex items-center gap-2 border-t border-slate-200 bg-white p-3 transition-[padding] duration-150"
                >
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Message ${activeConv.otherParticipant?.name}...`}
                    className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs outline-none focus:border-[#1d5744] focus:bg-white"
                  />
                  <button type="submit" disabled={sending || !draft.trim()} className="vuronix-gradient-btn inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white disabled:opacity-50">
                    <Send size={13} /> {sending ? "..." : "Send"}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </PanelShell>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<BrandLoader />}>
      <ChatContent />
    </Suspense>
  );
}
