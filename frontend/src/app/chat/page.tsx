"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Coins,
  Lock,
  Mail,
  MessageCircle,
  Search,
  Send,
  Sparkles,
  Users,
  X,
  Zap,
} from "lucide-react";
import { PanelShell, type PanelNavLink } from "@/components/PanelShell";
import { ButtonLoader, PageLoader } from "@/components/ui/Loader";
import { apiFetch, ApiError } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { getPanelPathForRole } from "@/lib/format";
import { useKeyboardViewport } from "@/hooks/useKeyboardViewport";

interface Conversation {
  _id: string;
  contextType: string;
  contextId?: string;
  contextTitle: string;
  lastMessageText: string;
  lastMessageAt: string;
  lastSenderId?: string;
  unreadCount: number;
  otherParticipant: {
    _id: string;
    name: string;
    email?: string;
    role: string;
    companyName?: string;
    isEmailVerified?: boolean;
  };
}

interface ChatMsg {
  _id: string;
  conversationId: string;
  senderId: string;
  senderName?: string;
  body: string;
  creditsUsed?: number;
  createdAt: string;
}

function formatThreadTime(dateStr?: string) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  return isToday
    ? d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

function ChatWorkspaceInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const initialConvId = sp.get("c") || sp.get("thread") || "";
  const initialDraft = sp.get("draft") || "";
  const { user, loading: authLoading } = useAuth();
  const { toast, openLowCreditModal } = useUI();

  const [convs, setConvs] = useState<Conversation[]>([]);
  const [threadSearch, setThreadSearch] = useState("");
  const [threadFilter, setThreadFilter] = useState<"all" | "both" | "chat">("all");
  const [activeId, setActiveId] = useState(initialConvId);
  const [showMobileChat, setShowMobileChat] = useState(Boolean(initialConvId));
  const showMobileChatRef = useRef(showMobileChat);
  useEffect(() => {
    showMobileChatRef.current = showMobileChat;
  }, [showMobileChat]);

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draft, setDraft] = useState(initialDraft);
  const [sending, setSending] = useState(false);
  const [unlockInfo, setUnlockInfo] = useState({
    chatUnlocked: true,
    emailUnlocked: false,
    canChat: true,
    tierLabel: "Entry Tier",
    creditCost: 2,
  });

  // Email quick-modal (mirrors through live message / mailto when email is unlocked)
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState("Connecting via PairWork");
  const [emailBody, setEmailBody] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const kb = useKeyboardViewport();

  const loadConvs = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch<{ items: Conversation[] }>("/chat/conversations");
      const items = data.items || [];
      setConvs(items);
      setActiveId((prev) => prev || items[0]?._id || "");
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    loadConvs();
  }, [loadConvs]);

  const activeConv = convs.find((c) => c._id === activeId) || null;

  useEffect(() => {
    if (!activeConv || !user) return;
    let active = true;
    apiFetch<{ data?: typeof unlockInfo }>(
      `/chat/unlock-status?recipientType=${encodeURIComponent(activeConv.contextType || "user")}&recipientId=${encodeURIComponent(activeConv.otherParticipant?._id || "")}&contextId=${encodeURIComponent(activeConv.contextId || "")}`
    )
      .then((d) => {
        if (!active || !d?.data) return;
        setUnlockInfo(d.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeConv?._id, user]);

  useEffect(() => {
    if (!activeId || !user) return;
    let cancelled = false;
    setLoadingMsgs(true);
    apiFetch<{ messages: ChatMsg[] }>(`/chat/conversations/${activeId}/messages`)
      .then((d) => {
        if (cancelled) return;
        setMessages(d.messages || []);
        setConvs((prev) => prev.map((c) => (c._id === activeId ? { ...c, unreadCount: 0 } : c)));
      })
      .catch((err) => {
        if (cancelled) return;
        if ((err as ApiError)?.status === 404) {
          setActiveId("");
          setMessages([]);
          setShowMobileChat(false);
          router.replace("/chat");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMsgs(false);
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
      cancelled = true;
      socket.emit("leave_conversation", activeId);
      socket.off("chat:message", onMsg);
    };
  }, [activeId, user, loadConvs, router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, kb.keyboardOpen, showMobileChat]);

  const selectConversation = (c: Conversation) => {
    setActiveId(c._id);
    setConvs((prev) => prev.map((row) => (row._id === c._id ? { ...row, unreadCount: 0 } : row)));
    setShowMobileChat(true);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!activeId || !clean) return;
    setSending(true);
    try {
      const res = await apiFetch<{ message: ChatMsg }>(`/chat/conversations/${activeId}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: clean }),
      });
      setMessages((prev) => (prev.some((m) => m._id === res.message._id) ? prev : [...prev, res.message]));
      setDraft("");
      loadConvs();
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.code === "LOW_CREDITS") {
        openLowCreditModal({ message: apiErr.message });
      } else {
        toast(apiErr.message || "Could not send message.", "error");
      }
    } finally {
      setSending(false);
    }
  };

  const handleSendMirroredEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !emailBody.trim()) return;
    setSendingEmail(true);
    try {
      const formatted = `Subject: ${emailSubject.trim()}\n\n${emailBody.trim()}`;
      const res = await apiFetch<{ message: ChatMsg }>(`/chat/conversations/${activeConv._id}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: formatted }),
      });
      setMessages((prev) => (prev.some((m) => m._id === res.message._id) ? prev : [...prev, res.message]));
      setEmailBody("");
      setEmailModalOpen(false);
      toast("Message sent & mirrored via email!", "success");
      loadConvs();
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.code === "LOW_CREDITS") {
        openLowCreditModal({ message: apiErr.message });
      } else {
        toast(apiErr.message || "Email failed.", "error");
      }
    } finally {
      setSendingEmail(false);
    }
  };

  const filteredConvs = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    return convs.filter((c) => {
      const hasEmail = Boolean(c.otherParticipant?.email);
      if (threadFilter === "both" && !hasEmail) return false;
      if (threadFilter === "chat" && hasEmail) return false;
      if (!q) return true;
      return `${c.otherParticipant?.name || ""} ${c.otherParticipant?.role || ""} ${c.contextTitle || ""} ${c.lastMessageText || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [convs, threadSearch, threadFilter]);

  const totalUnread = useMemo(
    () => convs.reduce((sum, c) => sum + Number(c.unreadCount || 0), 0),
    [convs]
  );
  const otherUnreadCount = useMemo(
    () => convs.reduce((sum, c) => (c._id === activeId ? sum : sum + Number(c.unreadCount || 0)), 0),
    [convs, activeId]
  );

  if (authLoading) {
    return <PageLoader title="Opening Messages" subtitle="Loading your conversations & credit balance..." fullScreen />;
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#faf8f4] px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg">
          <MessageCircle size={32} className="mx-auto text-[#1d5744]" />
          <h1 className="mt-4 text-2xl font-bold text-slate-950">PairWork Chat</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Sign in to chat directly with verified Businesses, Partners, Founders, and Consultants using your outreach credits.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <Link
              href="/login?next=/chat"
              className="vuronix-gradient-btn inline-flex h-11 items-center justify-center rounded-xl text-xs font-semibold text-white"
            >
              Log in →
            </Link>
            <Link
              href="/register?next=/chat"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800"
            >
              Create Account
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const isAdmin = user.role === "admin";
  const balance = Number(user.credits || 0);
  const activeCost = Number(unlockInfo.creditCost || 2);
  const isThreadUnlocked = Boolean(activeConv && unlockInfo.chatUnlocked);
  const chatLocked = !isAdmin && !isThreadUnlocked && balance < activeCost;
  const creditsHref = `${getPanelPathForRole(user.role)}/credits`;
  const otherEmail = activeConv?.otherParticipant?.email || "";
  const canDirectChat = isAdmin || unlockInfo.canChat !== false;

  const chatNav: PanelNavLink[] = [
    { label: "Messages / Chat", href: "/chat", icon: MessageCircle },
    { label: "Credits & Pricing", href: creditsHref, icon: Coins },
    { label: "Businesses", href: "/businesses", icon: Building2 },
    { label: "Business Partners", href: "/business-partners", icon: Briefcase },
    { label: "Consultants", href: "/consultancy", icon: Sparkles },
    { label: "Founders", href: "/founders", icon: Users },
  ];

  return (
    <>
      <PanelShell
        title="Messages"
        subtitle="PairWork"
        links={chatNav}
        activeHref="/chat"
        contentClassName="flex w-full min-w-0 flex-1 flex-col p-0 md:mx-auto md:max-w-[1380px] md:px-6 md:py-5"
      >
        <div className="flex h-[calc(100dvh-3.25rem)] w-full min-w-0 flex-1 flex-col overflow-hidden bg-white md:grid md:h-[calc(100dvh-7.5rem)] md:min-h-[520px] md:grid-cols-[300px_1fr] md:rounded-2xl md:border md:border-slate-200 md:shadow-sm">
          {/* Left: Conversation List */}
          <div
            className={`min-h-0 w-full min-w-0 flex-1 flex-col bg-white md:border-r md:border-slate-200 ${
              showMobileChat ? "hidden md:flex" : "flex"
            }`}
          >
            <div className="w-full min-w-0 border-b border-slate-100 px-4 py-3">
              <div className="flex min-w-0 items-center justify-between gap-2 pb-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <p className="truncate text-sm font-bold text-slate-950">Chats ({convs.length})</p>
                  {totalUnread > 0 && (
                    <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white tabular-nums">
                      {totalUnread > 99 ? "99+" : totalUnread}
                    </span>
                  )}
                </div>
                <Link
                  href={creditsHref}
                  className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 text-[10px] font-bold text-[#124034] hover:bg-emerald-100"
                >
                  <Zap size={10} /> {balance} cr
                </Link>
              </div>

              <div className="ia-console-search flex h-9 w-full min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5">
                <Search size={13} className="shrink-0 text-slate-400" />
                <input
                  value={threadSearch}
                  onChange={(e) => setThreadSearch(e.target.value)}
                  placeholder="Search conversations..."
                  className="min-w-0 flex-1 bg-transparent text-xs outline-none"
                />
              </div>

              <div className="mt-2.5 grid w-full grid-cols-3 gap-1.5">
                {(
                  [
                    ["all", "All"],
                    ["both", "Mail & Chat"],
                    ["chat", "Chat Only"],
                  ] as const
                ).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setThreadFilter(val)}
                    className={`h-7 truncate rounded-full border px-2 text-[10px] font-semibold transition ${
                      threadFilter === val
                        ? "border-[#0a2e24] bg-[#0a2e24] text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:border-[#1d5744]"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-h-0 w-full min-w-0 flex-1 divide-y divide-slate-100 overflow-x-hidden overflow-y-auto">
              {filteredConvs.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No chats yet. Pick a business, partner, consultant, or founder to start messaging.
                </div>
              ) : (
                filteredConvs.map((c) => {
                  const selected = activeId === c._id;
                  const unread = Number(c.unreadCount || 0);
                  const otherName = c.otherParticipant?.name || "Member";
                  const lastFromMe = c.lastSenderId && String(c.lastSenderId) === String(user._id);
                  return (
                    <button
                      key={c._id}
                      type="button"
                      onClick={() => selectConversation(c)}
                      className={`flex w-full min-w-0 items-center gap-3 px-4 py-3 text-left transition ${
                        selected
                          ? "bg-[#eef1e8]"
                          : unread > 0
                            ? "bg-emerald-50/40 hover:bg-emerald-50/70"
                            : "hover:bg-slate-50"
                      }`}
                    >
                      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0a2e24] text-xs font-bold text-white">
                        {otherName.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="flex min-w-0 items-center justify-between gap-2">
                          <p className="truncate text-[13px] font-bold text-slate-950">{otherName}</p>
                          <span
                            className={`shrink-0 text-[10px] tabular-nums ${
                              unread > 0 ? "font-bold text-emerald-700" : "text-slate-400"
                            }`}
                          >
                            {formatThreadTime(c.lastMessageAt)}
                          </span>
                        </div>
                        <div className="mt-0.5 flex min-w-0 items-center justify-between gap-2">
                          <p
                            className={`min-w-0 flex-1 truncate text-xs ${
                              unread > 0 ? "font-semibold text-slate-900" : "text-slate-500"
                            }`}
                          >
                            {lastFromMe ? "You: " : ""}
                            {c.lastMessageText || c.contextTitle}
                          </p>
                          {unread > 0 ? (
                            <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white tabular-nums">
                              {unread > 99 ? "99+" : unread}
                            </span>
                          ) : (
                            <span className="shrink-0 text-[9px] font-medium capitalize text-slate-400">
                              {c.otherParticipant?.role || c.contextType}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Active Chat Thread — WhatsApp-style full-screen pinned above mobile keyboard */}
          <div
            style={
              kb.isMobile && showMobileChat
                ? { top: kb.offsetTop, height: kb.height || "100dvh" }
                : undefined
            }
            className={`min-h-0 w-full min-w-0 flex-1 flex-col bg-[#faf8f4] ${
              showMobileChat ? "fixed inset-x-0 z-50 flex md:static md:inset-auto md:z-auto" : "hidden md:flex"
            }`}
          >
            {!activeConv ? (
              <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                <MessageCircle size={32} className="text-slate-300" />
                <h2 className="mt-3 text-base font-bold text-slate-900">Select a conversation</h2>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Start messaging Businesses, Partners, Consultants, or Founders directly. Sender unlocks once — follow-ups and all replies are free.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Link
                    href="/businesses"
                    className="ia-console-outline-btn rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800"
                  >
                    Browse Businesses →
                  </Link>
                  <Link
                    href="/founders"
                    className="ia-console-outline-btn rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800"
                  >
                    Browse Founders →
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {/* Thread Header */}
                <div className="flex w-full min-w-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-2.5 sm:px-4 sm:py-3">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowMobileChat(false)}
                      className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2 text-slate-700 md:hidden"
                      aria-label="Back to chats"
                    >
                      <ArrowLeft size={16} />
                      {otherUnreadCount > 0 && (
                        <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-600 px-1 text-[9px] font-bold text-white tabular-nums">
                          {otherUnreadCount > 99 ? "99+" : otherUnreadCount}
                        </span>
                      )}
                    </button>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0a2e24] text-xs font-bold text-white">
                      {(activeConv.otherParticipant?.name || "C").charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1 overflow-hidden">
                      <p className="truncate text-sm font-bold text-slate-950">
                        {activeConv.otherParticipant?.name || "Member"}
                      </p>
                      <p className="truncate text-[11px] capitalize text-slate-500">
                        {activeConv.otherParticipant?.role || activeConv.contextType} ·{" "}
                        {isAdmin
                          ? "Admin (Free)"
                          : isThreadUnlocked
                            ? "Unlocked · Free chat"
                            : `${unlockInfo.tierLabel} · ${activeCost} cr`}
                      </p>
                    </div>
                  </div>

                  {otherEmail && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmailSubject(`Connecting via PairWork — ${activeConv.contextTitle || activeConv.otherParticipant?.name}`);
                        setEmailModalOpen(true);
                      }}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-[#124034] hover:bg-emerald-100 sm:px-3"
                    >
                      <Mail size={13} />
                      <span className="hidden sm:inline">
                        {isAdmin || isThreadUnlocked ? "Email (Free)" : `Email (${activeCost} cr once)`}
                      </span>
                    </button>
                  )}
                </div>

                {/* Messages */}
                <div className="min-h-0 w-full min-w-0 flex-1 space-y-3 overflow-x-hidden overflow-y-auto px-3.5 py-4 sm:p-4">
                  {loadingMsgs ? (
                    <p className="py-12 text-center text-xs text-slate-500">Loading messages...</p>
                  ) : messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                      <p className="text-xs font-semibold text-slate-700">
                        Say hello to {activeConv.otherParticipant?.name}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Messages are delivered live on PairWork and mirrored via verified email.
                      </p>
                    </div>
                  ) : (
                    messages.map((m) => {
                      const mine = String(m.senderId) === String(user._id);
                      return (
                        <div key={m._id} className={`flex w-full min-w-0 ${mine ? "justify-end" : "justify-start"}`}>
                          <div
                            className={`max-w-[85%] min-w-0 break-words rounded-2xl px-3.5 py-2.5 text-[13px] shadow-xs [overflow-wrap:anywhere] sm:max-w-[78%] sm:text-xs ${
                              mine
                                ? "rounded-br-sm bg-[#0a2e24] text-white"
                                : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
                            }`}
                          >
                            {!mine && (
                              <p className="mb-0.5 text-[10px] font-bold text-[#1d5744]">
                                {m.senderName || activeConv.otherParticipant?.name}
                              </p>
                            )}
                            <p className="whitespace-pre-line leading-relaxed">{m.body}</p>
                            <p className={`mt-1 text-right text-[10px] ${mine ? "text-white/70" : "text-slate-400"}`}>
                              {m.createdAt
                                ? new Date(m.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
                                : ""}
                              {mine && m.creditsUsed && m.creditsUsed > 0 ? ` · -${m.creditsUsed} cr` : ""}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                {/* Unverified notice OR Low-credit lock OR Live composer */}
                {!canDirectChat ? (
                  <div className="border-t border-slate-200 bg-slate-50 p-4 text-center">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Lock size={13} /> Chat unavailable for unverified / seeded profile
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Chat unlocks after {activeConv.otherParticipant?.name} creates an account and verifies their email.
                    </p>
                  </div>
                ) : chatLocked ? (
                  <div className="border-t border-amber-200 bg-amber-50 p-4 text-center">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                      <Lock size={13} /> Chat Locked — Low Credits ({balance} left)
                    </p>
                    <p className="mt-0.5 text-[11px] text-amber-800">
                      Add credits to unlock messaging with {activeConv.otherParticipant?.name}.
                    </p>
                    <button
                      type="button"
                      onClick={() => router.push(creditsHref)}
                      className="vuronix-gradient-btn mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white"
                    >
                      <Zap size={13} /> Add Credits Now
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSend}
                    className="flex w-full min-w-0 shrink-0 items-center gap-2 border-t border-slate-200 bg-white px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-3"
                  >
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onFocus={() => {
                        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 220);
                      }}
                      placeholder={`Message ${activeConv.otherParticipant?.name || ""}...`}
                      className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-[16px] outline-none focus:border-[#1d5744] focus:bg-white sm:h-10 sm:text-xs"
                    />
                    <button
                      type="submit"
                      disabled={sending || !draft.trim()}
                      className="vuronix-gradient-btn inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white disabled:opacity-50 sm:h-10"
                    >
                      {sending ? (
                        <ButtonLoader label="..." />
                      ) : (
                        <>
                          <Send size={13} /> <span>Send</span>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </PanelShell>

      {/* Email Composer Modal */}
      {emailModalOpen && activeConv && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
          onClick={() => setEmailModalOpen(false)}
        >
          <form
            onSubmit={handleSendMirroredEmail}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3.5 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-950">
                  Email {activeConv.otherParticipant?.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Delivered in live chat &amp; mirrored to <strong>{otherEmail}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmailModalOpen(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <input
              required
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
              placeholder="Subject *"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#1d5744]"
            />
            <textarea
              required
              rows={5}
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              placeholder="Write your email message..."
              className="w-full rounded-xl border border-slate-200 p-3 text-xs outline-none focus:border-[#1d5744]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEmailModalOpen(false)}
                className="h-9 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                disabled={sendingEmail}
                className="vuronix-gradient-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white"
              >
                {sendingEmail ? (
                  <ButtonLoader label="Sending..." />
                ) : (
                  <>
                    <Mail size={13} /> Send &amp; Mirror Email
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<PageLoader title="Opening Messages" subtitle="Loading chat workspace..." fullScreen />}>
      <ChatWorkspaceInner />
    </Suspense>
  );
}
