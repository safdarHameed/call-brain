import {
  ChartBarIcon,
  EnvelopeIcon,
  ArrowTrendingUpIcon,
  HomeIcon,
  UsersIcon,
  BuildingOfficeIcon,
  ShieldCheckIcon,
  ChatBubbleLeftRightIcon,
  CogIcon,
  DocumentTextIcon,
  PhoneIcon,
  CircleStackIcon,
  CreditCardIcon,
  BoltIcon,
  ListBulletIcon,
  ClockIcon,
  LinkIcon,
  CloudIcon,
  Cog6ToothIcon,
  ClipboardIcon,
  VideoCameraIcon,
} from "@heroicons/react/24/solid";
import { NavigationItem } from "@/components/ui/unified-sidebar";

// Client/Main Dashboard Navigation
export const clientNavigationItems: NavigationItem[] = [
  { id: "dashboard", label: "Market Analysis", icon: ChartBarIcon, path: "" },
  {
    id: "agents",
    label: "Email Analysis",
    icon: EnvelopeIcon,
    path: "/agents",
    badge: "PRO",
  },
  {
    id: "insights",
    label: "Insights",
    icon: ArrowTrendingUpIcon,
    path: "/insights",
    badge: "PRO",
  },
];

// Admin Dashboard Navigation
export const adminNavigationItems: NavigationItem[] = [
  {
    id: "dashboard",
    label: "Home",
    icon: HomeIcon,
    path: "/dashboard",
  },
  {
    id: "users",
    label: "Users",
    icon: UsersIcon,
    path: "/users/list",
  },
  {
    id: "agencies",
    label: "Agencies",
    icon: BuildingOfficeIcon,
    path: "/agencies/list",
  },
  {
    id: "plans",
    label: "SaaS Configurator",
    icon: ShieldCheckIcon,
    path: "/plans",
  },
];

// Agency Dashboard Navigation
export const agencyNavigationItems: NavigationItem[] = [
  {
    id: "dashboard",
    label: "Home",
    icon: HomeIcon,
    path: "",
  },
  { id: "clients", label: "Clients", icon: UsersIcon, path: "/clients" },
  {
    id: "integrations",
    label: "Integrations",
    icon: BoltIcon,
    path: "/integrations",
  },
  {
    id: "saas-configurator",
    label: "SaaS Configurator",
    icon: CloudIcon,
    path: "/saas-configurator",
  },
  {
    id: "settings",
    label: "Settings",
    icon: CogIcon,
    path: "/settings",
  },
  {
    id: "how-it-works",
    label: "How It Works",
    icon: VideoCameraIcon,
    path: "/how-it-works",
  },
];

// Client Dashboard Navigation (for client users)
export const clientUserNavigationItems: NavigationItem[] = [
  { id: "dashboard", label: "Home", icon: HomeIcon, path: "" },
  {
    id: "agents",
    label: "Agents",
    icon: UsersIcon,
    path: "/agents",
  },
  { id: "files", label: "Files", icon: DocumentTextIcon, path: "/files" },
  { id: "functions", label: "Functions", icon: CogIcon, path: "/functions" },
  {
    id: "knowledgebase",
    label: "Knowledge Base",
    icon: CircleStackIcon,
    path: "/knowledgebase",
  },
  {
    id: "phone-numbers",
    label: "Phone Numbers",
    icon: PhoneIcon,
    path: "/phone-numbers",
  },
  {
    id: "call-logs",
    label: "Call Logs",
    icon: ClockIcon,
    path: "/call-logs",
  },
  {
    id: "post-call-analysis",
    label: "Post Call Analysis",
    icon: ClipboardIcon,
    path: "/post-call-analysis",
  },
  {
    id: "integrations",
    label: "Integrations",
    icon: BoltIcon,
    path: "/integrations",
  },
  {
    id: "settings",
    label: "Settings",
    icon: Cog6ToothIcon,
    path: "/settings",
  },
];
