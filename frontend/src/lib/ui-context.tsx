"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { apiFetch } from "./api";
import { getSocket } from "./socket";
import { useAuth } from "./auth-context";
import { showSystemNotification } from "./firebasePush";

export interface PublicCounts {
  businesses: number;
  investors: number;
  consultants: number;
  founders: number;
  cofounders: number;
  partners?: number;
  courses: number;
  events: number;
  blogs: number;
}

export interface MeetingPopupData {
  bookingId: string;
  consultantName: string;
  clientName: string;
  platform: string;
  meetingUrl: string;
  scheduledStart: string;
  minutesUntil: number;
  urgent?: boolean;
}

export interface UnlockTarget {
  targetType: "business" | "investor" | "consultant" | "partner" | "founder" | "cofounder";
  targetId: string;
  name: string;
  subtitle?: string;
  creditCost?: number;
  creditTier?: string;
  onUnlocked?: (details: Record<string, unknown>) => void;
}

export interface OutreachTarget {
  targetType: "business" | "investor" | "consultant" | "partner" | "founder" | "cofounder";
  targetId: string;
  name: string;
  subtitle?: string;
  creditCost?: number;
  creditTier?: string;
}

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastItem {
  id: number;
  title: string;
  message: string;
  type: "success" | "error" | "warning" | "info";
  duration: number;
  action?: ToastAction;
  leaving?: boolean;
}

interface UIContextValue {
  counts: PublicCounts;
  refreshCounts: () => Promise<void>;
  drawerOpen: boolean;
  setDrawerOpen: (v: boolean) => void;
  toast: (
    message: string,
    type?: "success" | "error" | "warning" | "info",
    options?: { title?: string; duration?: number; action?: ToastAction }
  ) => void;
  lowCreditModal: { open: boolean; required?: number; tier?: string; message?: string };
  openLowCreditModal: (info: { required?: number; tier?: string; message?: string }) => void;
  closeLowCreditModal: () => void;
  outreachModal: OutreachTarget | null;
  openOutreachModal: (target: OutreachTarget) => void;
  closeOutreachModal: () => void;
  unlockModal: UnlockTarget | null;
  openUnlockModal: (target: UnlockTarget) => void;
  closeUnlockModal: () => void;
  unlockedKeys: Set<string>;
  isProfileUnlocked: (targetType: string, targetId: string) => boolean;
  markProfileUnlocked: (targetType: string, targetId: string) => void;
  meetingPopup: MeetingPopupData | null;
  dismissMeetingPopup: () => void;
  unreadNotifications: number;
  setUnreadNotifications: (n: number) => void;
  unreadConsultancyMessages: number;
  unreadConsultancyByBooking: Record<string, number>;
  refreshUnreadConsultancy: () => Promise<void>;
  adminNewInquiries: number;
  setAdminNewInquiries: (n: number) => void;
}

const defaultCounts: PublicCounts = {
  businesses: 0,
  investors: 0,
  consultants: 0,
  founders: 0,
  cofounders: 0,
  partners: 0,
  courses: 0,
  events: 0,
  blogs: 0,
};

const VARIANT_STYLES = {
  error: {
    icon: AlertCircle,
    iconWrap: "bg-red-50 text-red-600",
    bar: "bg-red-600",
    actionBtn: "bg-[#0a2e24] text-white hover:bg-[#124034]",
  },
  success: {
    icon: CheckCircle2,
    iconWrap: "bg-emerald-50 text-emerald-700",
    bar: "bg-[#0a2e24]",
    actionBtn: "bg-[#0a2e24] text-white hover:bg-[#124034]",
  },
  warning: {
    icon: AlertTriangle,
    iconWrap: "bg-amber-50 text-amber-600",
    bar: "bg-amber-500",
    actionBtn: "bg-[#0a2e24] text-white hover:bg-[#124034]",
  },
  info: {
    icon: Info,
    iconWrap: "bg-[#e9eee0] text-[#0a2e24]",
    bar: "bg-[#1d5744]",
    actionBtn: "bg-[#0a2e24] text-white hover:bg-[#124034]",
  },
};

const UIContext = createContext<UIContextValue>({
  counts: defaultCounts,
  refreshCounts: async () => {},
  drawerOpen: false,
  setDrawerOpen: () => {},
  toast: () => {},
  lowCreditModal: { open: false },
  openLowCreditModal: () => {},
  closeLowCreditModal: () => {},
  outreachModal: null,
  openOutreachModal: () => {},
  closeOutreachModal: () => {},
  unlockModal: null,
  openUnlockModal: () => {},
  closeUnlockModal: () => {},
  unlockedKeys: new Set<string>(),
  isProfileUnlocked: () => false,
  markProfileUnlocked: () => {},
  meetingPopup: null,
  dismissMeetingPopup: () => {},
  unreadNotifications: 0,
  setUnreadNotifications: () => {},
  unreadConsultancyMessages: 0,
  unreadConsultancyByBooking: {},
  refreshUnreadConsultancy: async () => {},
  adminNewInquiries: 0,
  setAdminNewInquiries: () => {},
});

export function UIProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [counts, setCounts] = useState<PublicCounts>(defaultCounts);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lowCreditModal, setLowCreditModal] = useState<{ open: boolean; required?: number; tier?: string; message?: string }>({ open: false });
  const [outreachModal, setOutreachModal] = useState<OutreachTarget | null>(null);
  const [unlockModal, setUnlockModal] = useState<UnlockTarget | null>(null);
  const [unlockedKeys, setUnlockedKeys] = useState<Set<string>>(new Set());
  const [meetingPopup, setMeetingPopup] = useState<MeetingPopupData | null>(null);

  const isProfileUnlocked = useCallback(
    (targetType: string, targetId: string) => {
      if (user?.role === "admin") return true;
      return unlockedKeys.has(`${targetType}:${String(targetId)}`);
    },
    [user, unlockedKeys]
  );

  const markProfileUnlocked = useCallback((targetType: string, targetId: string) => {
    setUnlockedKeys((prev) => {
      const next = new Set(prev);
      next.add(`${targetType}:${String(targetId)}`);
      return next;
    });
  }, []);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadConsultancyMessages, setUnreadConsultancyMessages] = useState(0);
  const [unreadConsultancyByBooking, setUnreadConsultancyByBooking] = useState<Record<string, number>>({});
  const [adminNewInquiries, setAdminNewInquiries] = useState(0);

  const refreshUnreadConsultancy = useCallback(async () => {
    if (!user) {
      setUnreadConsultancyMessages(0);
      setUnreadConsultancyByBooking({});
      return;
    }
    try {
      const res = await apiFetch<{ total: number; byBooking: Record<string, number> }>(
        "/consultants/bookings/unread-count"
      );
      setUnreadConsultancyMessages(res.total || 0);
      setUnreadConsultancyByBooking(res.byBooking || {});
    } catch {
      // ignore
    }
  }, [user]);

  const refreshCounts = useCallback(async () => {
    try {
      const res = await apiFetch<{ counts: PublicCounts }>("/cms/public-counts");
      if (res.counts) setCounts(res.counts);
    } catch {
      // silent fallback
    }
  }, []);

  useEffect(() => {
    refreshCounts();
  }, [refreshCounts]);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 220);
  }, []);

  const toast = useCallback(
    (
      message: string,
      type: "success" | "error" | "warning" | "info" = "info",
      options?: { title?: string; duration?: number; action?: ToastAction }
    ) => {
      const id = Date.now() + Math.random();
      const defaults = { error: "Error", success: "Success", warning: "Attention", info: "Notice" };
      const duration = options?.duration ?? (type === "error" ? 5000 : 3800);
      setToasts((prev) => [
        ...prev.slice(-2),
        { id, type, title: options?.title || defaults[type], message, duration, action: options?.action },
      ]);
      setTimeout(() => dismissToast(id), duration);
    },
    [dismissToast]
  );

  useEffect(() => {
    if (!user) {
      setUnreadNotifications(0);
      setUnreadConsultancyMessages(0);
      setUnreadConsultancyByBooking({});
      setAdminNewInquiries(0);
      setUnlockedKeys(new Set());
      return;
    }
    if (user.role === "admin") {
      apiFetch<{ count: number }>("/admin/inquiries/count")
        .then((d) => setAdminNewInquiries(d.count || 0))
        .catch(() => {});
    }
    apiFetch<{ unreadCount: number }>("/notifications")
      .then((d) => setUnreadNotifications(d.unreadCount || 0))
      .catch(() => {});
    apiFetch<{ unlockedKeys: string[] }>("/credits/unlocks")
      .then((d) => setUnlockedKeys(new Set(d.unlockedKeys || [])))
      .catch(() => {});
    refreshUnreadConsultancy();

    const socket = getSocket();
    const onMeeting = (payload: MeetingPopupData) => {
      setMeetingPopup(payload);
      toast(`Consultation starting in ${payload.minutesUntil} min!`, "info", { title: "Upcoming Meeting" });
    };
    const onNotif = () => {
      setUnreadNotifications((n) => n + 1);
    };
    const onConsultMsg = (payload: {
      bookingId?: string;
      senderId?: string;
      senderName?: string;
      text?: string;
      linkUrl?: string;
    }) => {
      if (!payload || String(payload.senderId) === String(user._id)) return;
      refreshUnreadConsultancy();
      const title = `New message from ${payload.senderName || "Advisor"}`;
      const body = payload.text ? payload.text.slice(0, 140) : "You received a new consultation message.";
      const link = payload.linkUrl || (user.role === "consultant" ? "/consultancy-panel?tab=chat" : "/client-panel");
      // Trigger WhatsApp-style native mobile status bar / OS sidebar notification
      showSystemNotification({
        title,
        body,
        link,
        tag: payload.bookingId ? `pw-chat-${payload.bookingId}` : undefined,
      }).catch(() => {});
      toast(body, "info", {
        title,
        duration: 6000,
        action: {
          label: "Open Chat →",
          onClick: () => {
            if (typeof window !== "undefined") window.location.href = link;
          },
        },
      });
    };
    const onInquiryNew = (payload: { inquiry?: { name?: string; subject?: string }; newCount?: number }) => {
      if (user.role !== "admin") return;
      if (typeof payload?.newCount === "number") setAdminNewInquiries(payload.newCount);
      else setAdminNewInquiries((n) => n + 1);
      toast(payload?.inquiry?.subject || "A user submitted a new enquiry.", "info", {
        title: `New Enquiry — ${payload?.inquiry?.name || "User"}`,
        duration: 6000,
        action: {
          label: "View Enquiries →",
          onClick: () => {
            if (typeof window !== "undefined") window.location.href = "/admin/inquiries";
          },
        },
      });
    };
    const onInquiryCount = (payload: { count?: number }) => {
      if (user.role === "admin" && typeof payload?.count === "number") {
        setAdminNewInquiries(payload.count);
      }
    };
    const onInquiryReply = (payload: { inquiry?: { subject?: string }; reply?: { body?: string } }) => {
      const title = `Admin replied: ${payload?.inquiry?.subject || "Your Enquiry"}`;
      const body = payload?.reply?.body ? payload.reply.body.slice(0, 140) : "Open your enquiry thread to read the response.";
      toast(body, "success", {
        title,
        duration: 7000,
        action: {
          label: "View Reply →",
          onClick: () => {
            if (typeof window !== "undefined") window.location.href = "/contact";
          },
        },
      });
    };
    socket.on("meeting:reminder", onMeeting);
    socket.on("notification:new", onNotif);
    socket.on("consultancy:message", onConsultMsg);
    socket.on("inquiry:new", onInquiryNew);
    socket.on("inquiry:count", onInquiryCount);
    socket.on("inquiry:reply", onInquiryReply);
    return () => {
      socket.off("meeting:reminder", onMeeting);
      socket.off("notification:new", onNotif);
      socket.off("consultancy:message", onConsultMsg);
      socket.off("inquiry:new", onInquiryNew);
      socket.off("inquiry:count", onInquiryCount);
      socket.off("inquiry:reply", onInquiryReply);
    };
  }, [user, toast, refreshUnreadConsultancy]);

  return (
    <UIContext.Provider
      value={{
        counts,
        refreshCounts,
        drawerOpen,
        setDrawerOpen,
        toast,
        lowCreditModal,
        openLowCreditModal: (info) => setLowCreditModal({ open: true, ...info }),
        closeLowCreditModal: () => setLowCreditModal({ open: false }),
        outreachModal,
        openOutreachModal: (target) => setOutreachModal(target),
        closeOutreachModal: () => setOutreachModal(null),
        unlockModal,
        openUnlockModal: (target) => setUnlockModal(target),
        closeUnlockModal: () => setUnlockModal(null),
        unlockedKeys,
        isProfileUnlocked,
        markProfileUnlocked,
        meetingPopup,
        dismissMeetingPopup: () => setMeetingPopup(null),
        unreadNotifications,
        setUnreadNotifications,
        unreadConsultancyMessages,
        unreadConsultancyByBooking,
        refreshUnreadConsultancy,
        adminNewInquiries,
        setAdminNewInquiries,
      }}
    >
      {children}
      {/* investorBuddy-style Top-Center Toast Stack with Animated Progress Bar */}
      {toasts.length > 0 && (
        <div
          aria-label="Notifications"
          className="pointer-events-none fixed left-1/2 top-4 z-[200] flex w-[calc(100%-1.5rem)] max-w-[420px] -translate-x-1/2 flex-col gap-2 sm:top-6"
        >
          {toasts.map((item) => {
            const st = VARIANT_STYLES[item.type] || VARIANT_STYLES.info;
            const Icon = st.icon;
            return (
              <div
                key={item.id}
                className={`pointer-events-auto relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_14px_38px_-10px_rgba(15,23,42,0.18)] ${
                  item.leaving ? "ib-toast-exit" : "ib-toast-enter"
                }`}
              >
                <div className="flex items-start gap-3 px-4 py-3 pr-3">
                  <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${st.iconWrap}`}>
                    <Icon className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0 flex-1 pt-0.5">
                    <p className="text-[13px] font-semibold leading-tight text-slate-900">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{item.message}</p>
                    {item.action && (
                      <button
                        type="button"
                        onClick={() => { item.action?.onClick(); dismissToast(item.id); }}
                        className={`mt-2 inline-flex items-center rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${st.actionBtn}`}
                      >
                        {item.action.label}
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissToast(item.id)}
                    aria-label="Dismiss"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="h-[3px] w-full bg-slate-100">
                  <div
                    className={`h-full origin-left ${st.bar}`}
                    style={{
                      animationName: "ib-toast-progress",
                      animationDuration: `${item.duration}ms`,
                      animationTimingFunction: "linear",
                      animationFillMode: "forwards",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </UIContext.Provider>
  );
}

export const useUI = () => useContext(UIContext);
