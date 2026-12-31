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
  CircleDollarSign,
  Compass,
  HandCoins,
  TrendingUp,
} from "lucide-react";
import type { PanelNavLink } from "@/components/PanelShell";

export const BUSINESS_NAV: PanelNavLink[] = [
  { label: "My Businesses", href: "/business-panel", icon: LayoutDashboard },
  { label: "Add Project / Business", href: "/business-panel/projects/new", icon: PlusCircle },
  { label: "Packages & Credits", href: "/business-panel/credits", icon: Coins },
  { label: "Messages / Chat", href: "/chat", icon: MessageSquare },
];

export const INVESTOR_NAV: PanelNavLink[] = [
  { label: "Bids & Portfolio", href: "/investor-panel?tab=investments", icon: CircleDollarSign },
  { label: "Analytics", href: "/investor-panel?tab=overview", icon: TrendingUp },
  { label: "Investor Profile", href: "/investor-panel?tab=thesis", icon: Briefcase },
  { label: "Credits & Plans", href: "/investor-panel/credits", icon: Coins },
  { label: "Messages / Chat", href: "/chat", icon: MessageSquare },
  { label: "Browse Businesses", href: "/businesses", icon: Compass },
];

export const CONSULTANT_NAV: PanelNavLink[] = [
  { label: "Dashboard & Earnings", href: "/consultancy-panel", icon: LayoutDashboard },
  { label: "My Profile & Approval", href: "/consultancy-panel/profile", icon: Users },
  { label: "Time Slot Scheduler", href: "/consultancy-panel/slots", icon: CalendarClock },
  { label: "Credits & Plans", href: "/consultancy-panel/credits", icon: Coins },
  { label: "Client Messages", href: "/chat", icon: MessageSquare },
];

export const PARTNER_NAV: PanelNavLink[] = [
  { label: "Dashboard", href: "/partner-panel", icon: LayoutDashboard },
  { label: "My Partner Profile", href: "/partner-panel/profile", icon: Users },
  { label: "Browse Partners", href: "/business-partners", icon: Briefcase },
  { label: "Explore Businesses", href: "/businesses", icon: Building2 },
  { label: "Explore Founders", href: "/founders", icon: Compass },
  { label: "Plans & Credits", href: "/partner-panel/credits", icon: Coins },
  { label: "Messages / Chat", href: "/chat", icon: MessageSquare },
];

export const CLIENT_NAV: PanelNavLink[] = [
  { label: "My Sessions", href: "/client-panel", icon: Video },
  { label: "Browse Consultants", href: "/consultancy", icon: Search },
  { label: "Credits & Plans", href: "/client-panel/credits", icon: Coins },
  { label: "Messages / Chat", href: "/chat", icon: MessageSquare },
];

export const ADMIN_NAV: PanelNavLink[] = [
  { label: "Overview", href: "/admin", icon: ShieldCheck },
  { label: "Analytics & Reports", href: "/admin/analytics", icon: BarChart3 },
  { label: "Approval Queue", href: "/admin/approvals", icon: ShieldCheck },
  { label: "Manage Users", href: "/admin/users", icon: Users },
  { label: "Businesses", href: "/admin/businesses", icon: Building2 },
  { label: "Investors Network", href: "/admin/investors", icon: CircleDollarSign },
  { label: "Bid Control Desk", href: "/admin/bids", icon: HandCoins },
  { label: "Consultants", href: "/admin/consultants", icon: Briefcase },
  { label: "Weekly Payouts & Ledger", href: "/admin/payouts", icon: Wallet },
  { label: "Courses", href: "/admin/courses", icon: GraduationCap },
  { label: "Events", href: "/admin/events", icon: Calendar },
  { label: "Scheduled Blog", href: "/admin/blogs", icon: FileText },
  { label: "Coupons", href: "/admin/coupons", icon: Tag },
  { label: "Welcome Mail Studio", href: "/admin/welcome-mail", icon: FileText },
  { label: "Notifications Broadcast", href: "/admin/notifications", icon: Bell },
  { label: "Inquiries", href: "/admin/inquiries", icon: Inbox },
  { label: "Jobs Workspace", href: "/admin/jobs", icon: Briefcase },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

export const ADMIN_JOBS_NAV: PanelNavLink[] = [
  { label: "Job Dashboard", href: "/admin/jobs", icon: BarChart3 },
  { label: "Job Listings", href: "/admin/jobs?tab=listings", icon: Briefcase },
  { label: "Applicants", href: "/admin/jobs?tab=applicants", icon: Users },
  { label: "Interviews", href: "/admin/jobs?tab=interviews", icon: CalendarClock },
  { label: "Post New Job", href: "/admin/jobs?tab=new", icon: PlusCircle },
];
