"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bell,
  BellRing,
  Calendar,
  CheckCheck,
  CheckCircle2,
  CircleDollarSign,
  MessageCircle,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useUI } from "@/lib/ui-context";
import { getSocket } from "@/lib/socket";
import {
  enableFirebasePushNotifications,
  getNotificationPermission,
  showSystemNotification,
} from "@/lib/firebasePush";

interface NotifItem {
  _id: string;
  title: string;
  body: string;
  type: string;
  linkUrl?: string;
  isRead: boolean;
  createdAt: string;
}

function getNotifStyle(type: string) {
  if (type === "approval") {
    return { icon: CheckCircle2, iconClass: "bg-emerald-50 text-[#1d5744] border-emerald-200", badge: "Review", dot: "bg-[#1d5744]" };
  }
  if (type === "outbid") {
    return { icon: TrendingUp, iconClass: "bg-rose-50 text-rose-600 border-rose-200", badge: "Outbid", dot: "bg-rose-500" };
  }
  if (type === "bid" || type === "bid_competing" || type === "bid_status") {
    return { icon: CircleDollarSign, iconClass: "bg-emerald-50 text-[#1d5744] border-emerald-200", badge: "Bid", dot: "bg-[#1d5744]" };
  }
  if (type === "chat") {
    return { icon: MessageCircle, iconClass: "bg-[#e9eee0] text-[#0a2e24] border-[#c8d4b4]", badge: "Message", dot: "bg-[#0a2e24]" };
  }
  if (type === "meeting") {
    return { icon: Calendar, iconClass: "bg-amber-50 text-amber-700 border-amber-200", badge: "Meeting", dot: "bg-amber-500" };
  }
  if (type === "payment") {
    return { icon: Sparkles, iconClass: "bg-emerald-50 text-[#1d5744] border-emerald-200", badge: "Payment", dot: "bg-emerald-500" };
  }
  if (type === "error") {
    return { icon: AlertCircle, iconClass: "bg-rose-50 text-rose-600 border-rose-200", badge: "Action", dot: "bg-rose-500" };
  }
  return { icon: Bell, iconClass: "bg-slate-100 text-slate-700 border-slate-200", badge: "Update", dot: "bg-[#1d5744]" };
}

function timeAgo(iso?: string) {
  if (!iso) return "";
  const sec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (sec < 60) return "Just now";
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
}

export function NotificationBell() {
  const { user } = useAuth();
  const { toast, setUnreadNotifications } = useUI();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [items, setItems] = useState<NotifItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [osPerm, setOsPerm] = useState<NotificationPermission | "unsupported">("default");
  const [enablingOs, setEnablingOs] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOsPerm(getNotificationPermission());
  }, [open]);

  const handleEnableOsAlerts = async () => {
    setEnablingOs(true);
    try {
      await enableFirebasePushNotifications();
      setOsPerm(getNotificationPermission());
      toast("Laptop & mobile notification tray alerts enabled!", "success");
    } catch (err) {
      setOsPerm(getNotificationPermission());
      toast((err as Error).message || "Could not enable device notifications.", "error");
    } finally {
      setEnablingOs(false);
    }
  };

  const unreadCount = items.filter((n) => !n.isRead).length;

  const load = async (silent = false) => {
    if (!user) return;
    if (!silent) setLoading(true);
    try {
      const data = await apiFetch<{ items: NotifItem[]; unreadCount: number }>("/notifications");
      setItems(data.items || []);
      setUnreadNotifications(data.unreadCount || 0);
    } catch {
      // ignore
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }
    load(true);
    const socket = getSocket();
    const onNew = (incoming: NotifItem) => {
      const normalized: NotifItem = {
        ...incoming,
        _id: incoming._id || `live-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        isRead: Boolean(incoming.isRead),
        createdAt: incoming.createdAt || new Date().toISOString(),
      };
      setItems((prev) => {
        if (prev.some((x) => x._id === normalized._id)) return prev;
        const next = [normalized, ...prev].slice(0, 30);
        setUnreadNotifications(next.filter((n) => !n.isRead).length);
        return next;
      });
      // Deliver to OS Notification Center (laptop sidebar tray & mobile browser shade)
      showSystemNotification({
        title: normalized.title || "BusinessAlly",
        body: normalized.body,
        link: normalized.linkUrl || "/",
        tag: normalized._id,
      }).catch(() => {});

      toast(normalized.body, normalized.type === "approval" ? "success" : "info", {
        title: normalized.title || "New Notification",
        duration: 6000,
        action: normalized.linkUrl
          ? {
              label: "Open →",
              onClick: () => {
                window.location.href = normalized.linkUrl || "/";
              },
            }
          : undefined,
      });
    };
    const onReconnect = () => load(true);
    socket.on("notification:new", onNew);
    socket.on("connect", onReconnect);
    const interval = setInterval(() => load(true), 30000);
    return () => {
      socket.off("notification:new", onNew);
      socket.off("connect", onReconnect);
      clearInterval(interval);
    };
  }, [user]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  if (!user) return null;

  const markRead = async (ids?: string[]) => {
    try {
      await apiFetch("/notifications/mark-read", {
        method: "POST",
        body: JSON.stringify(ids ? { ids } : {}),
      });
      setItems((prev) =>
        prev.map((n) => (!ids || ids.includes(n._id) ? { ...n, isRead: true } : n))
      );
      setUnreadNotifications(ids ? Math.max(0, unreadCount - ids.length) : 0);
    } catch {
      // ignore
    }
  };

  const visible = filter === "unread" ? items.filter((n) => !n.isRead) : items;

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) load();
        }}
        aria-label="Notifications"
        className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition ${
          open
            ? "border-[#1d5744] bg-[#e9eee0] text-[#0a2e24]"
            : "border-slate-200 bg-white text-slate-700 hover:border-[#1d5744] hover:bg-[#e9eee0] hover:text-[#0a2e24]"
        }`}
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <>
            <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 animate-ping rounded-full bg-rose-500/60" />
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-red-600 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          </>
        )}
      </button>

      {open && (
        <div className="vuronix-surface fixed inset-x-3 top-[68px] z-[80] overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_24px_60px_-18px_rgba(10,46,36,0.28)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-[360px]">
          <div className="relative border-b border-slate-100 px-4 pb-3 pt-3.5">
            <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#0a2e24] via-[#1d5744] to-[#4fa068]" />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#c8d4b4] bg-[#e9eee0] text-[#0a2e24]">
                  <Bell size={15} />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-950">Alert Center</p>
                  <p className="text-[10px] text-slate-500">
                    {unreadCount > 0 ? `${unreadCount} unread alert${unreadCount === 1 ? "" : "s"}` : "You're all caught up"}
                  </p>
                </div>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markRead()}
                  className="inline-flex items-center gap-1 rounded-full border border-[#c8d4b4] bg-[#e9eee0] px-2.5 py-1 text-[10px] font-semibold text-[#0a2e24] hover:bg-[#dce4c9]"
                >
                  <CheckCheck size={12} /> Mark all read
                </button>
              )}
            </div>

            <div className="mt-3 flex gap-1.5 rounded-xl border border-slate-200/80 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`flex-1 rounded-lg py-1 text-[11px] font-semibold transition ${
                  filter === "all" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500"
                }`}
              >
                All ({items.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter("unread")}
                className={`flex-1 rounded-lg py-1 text-[11px] font-semibold transition ${
                  filter === "unread" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500"
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>

            {osPerm !== "granted" && osPerm !== "unsupported" && (
              <button
                type="button"
                disabled={enablingOs || osPerm === "denied"}
                onClick={handleEnableOsAlerts}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#c8d4b4] bg-[#eef1e8] px-3 py-2 text-[11px] font-semibold text-[#0a2e24] transition hover:bg-[#dce4c9] disabled:opacity-60"
              >
                <BellRing size={13} />
                {osPerm === "denied"
                  ? "Device notifications blocked in browser settings"
                  : enablingOs
                    ? "Enabling..."
                    : "Enable Laptop & Mobile Tray Alerts"}
              </button>
            )}
          </div>

          <div className="max-h-[360px] divide-y divide-slate-100 overflow-y-auto p-1.5">
            {loading ? (
              <p className="py-10 text-center text-xs text-slate-500">Fetching latest alerts...</p>
            ) : visible.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Bell size={20} className="mx-auto text-slate-300" />
                <p className="mt-2 text-xs font-semibold text-slate-700">
                  {filter === "unread" ? "No unread alerts" : "No notifications yet"}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Approvals, messages &amp; meeting reminders appear here in real time.
                </p>
              </div>
            ) : (
              visible.map((item) => {
                const st = getNotifStyle(item.type);
                const Icon = st.icon;
                const inner = (
                  <div
                    onClick={() => {
                      if (!item.isRead) markRead([item._id]);
                      setOpen(false);
                    }}
                    className={`relative flex items-start gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-slate-50 ${
                      !item.isRead ? "bg-[#e9eee0]/50" : ""
                    }`}
                  >
                    {!item.isRead && (
                      <span className={`absolute bottom-3 left-1 top-3 w-[3px] rounded-full ${st.dot}`} />
                    )}
                    <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${st.iconClass}`}>
                      <Icon size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-slate-950">{item.title}</span>
                        <span className="shrink-0 text-[10px] text-slate-400">{timeAgo(item.createdAt)}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">{item.body}</p>
                      <span className="mt-1.5 inline-block rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[9px] font-bold uppercase text-slate-600">
                        {st.badge}
                      </span>
                    </div>
                  </div>
                );
                return item.linkUrl ? (
                  <Link key={item._id} href={item.linkUrl} className="block">{inner}</Link>
                ) : (
                  <button key={item._id} type="button" className="block w-full">{inner}</button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
