import {
  LayoutDashboard,
  PlusCircle,
  Coins,
  MessageSquare,
  Search,
  CalendarClock,
  Video,
  Users,
  ShieldCheck,
  Building2,
  Briefcase,
  Wallet,
  GraduationCap,
  Calendar,
  FileText,
  Tag,
  Bell,
  Inbox,
  BarChart3,
  Settings,
} from "lucide-react";
import type { PanelNavLink } from "@/components/PanelShell";

export const BUSINESS_NAV: PanelNavLink[] = [
  { label: "My Businesses", href: "/business-panel", icon: LayoutDashboard },
  { label: "Add Project / Business", href: "/business-panel/projects/new", icon: PlusCircle },
  { label: "Credits & Plans", href: "/business-panel/credits", icon: Coins },
  { label: "Messages / Chat", href: "/chat", icon: MessageSquare },
];

export const CONSULTANT_NAV: PanelNavLink[] = [
  { label: "Dashboard & Earnings", href: "/consultancy-panel", icon: LayoutDashboard },
  { label: "Time Slot Scheduler", href: "/consultancy-panel/slots", icon: CalendarClock },
  { label: "Credits & Plans", href: "/consultancy-panel/credits", icon: Coins },
  { label: "Client Messages", href: "/chat", icon: MessageSquare },
];

export const CLIENT_NAV: PanelNavLink[] = [
  { label: "My Sessions", href: "/client-panel", icon: Video },
  { label: "Browse Consultants", href: "/consultancy", icon: Search },
  { label: "Credits & Plans", href: "/client-panel/credits", icon: Coins },
  { label: "Messages / Chat", href: "/chat", icon: MessageSquare },
];

export const ADMIN_NAV: PanelNavLink[] = [
  { label: "Overview & Analytics", href: "/admin", icon: BarChart3 },
  { label: "Approval Queue", href: "/admin/approvals", icon: ShieldCheck },
  { label: "Manage Users", href: "/admin/users", icon: Users },
  { label: "Businesses", href: "/admin/businesses", icon: Building2 },
  { label: "Consultants", href: "/admin/consultants", icon: Briefcase },
  { label: "Weekly Payouts & Ledger", href: "/admin/payouts", icon: Wallet },
  { label: "Courses", href: "/admin/courses", icon: GraduationCap },
  { label: "Events", href: "/admin/events", icon: Calendar },
  { label: "Scheduled Blog", href: "/admin/blogs", icon: FileText },
  { label: "Coupons", href: "/admin/coupons", icon: Tag },
  { label: "Notifications Broadcast", href: "/admin/notifications", icon: Bell },
  { label: "Inquiries", href: "/admin/inquiries", icon: Inbox },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];
