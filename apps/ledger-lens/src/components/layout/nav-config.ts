import {
  BarChart3,
  BookOpen,
  CreditCard,
  DollarSign,
  History,
  Home,
  LineChart,
  Receipt,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Brokers whose exports contain the data this page needs; omitted = all. */
  brokers?: string[];
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

/** Pages grouped by the question they answer. */
export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Portfolio",
    items: [
      { href: "/overview", label: "Overview", icon: Home },
      { href: "/holdings", label: "Holdings", icon: BookOpen },
      { href: "/risk", label: "Risk", icon: ShieldAlert },
    ],
  },
  {
    title: "Activity",
    items: [
      { href: "/trades", label: "Trades", icon: CreditCard },
      {
        href: "/cashflows",
        label: "Cash Flows",
        icon: BarChart3,
        brokers: ["ibkr"],
      },
      { href: "/income", label: "Income", icon: DollarSign, brokers: ["ibkr"] },
    ],
  },
  {
    title: "Performance",
    items: [
      { href: "/trends", label: "Trends", icon: LineChart, brokers: ["ibkr"] },
      { href: "/tax", label: "P&L & Tax", icon: Receipt },
    ],
  },
  {
    title: "Data",
    items: [{ href: "/history", label: "Upload History", icon: History }],
  },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export const BROKER_LABELS: Record<string, string> = {
  ibkr: "IBKR",
  moomoo: "Moomoo",
};

/** True when the page has data for the selected broker (null = all brokers). */
export function pageSupportsBroker(
  item: Pick<NavItem, "brokers">,
  broker: string | null,
): boolean {
  return !broker || !item.brokers || item.brokers.includes(broker);
}
