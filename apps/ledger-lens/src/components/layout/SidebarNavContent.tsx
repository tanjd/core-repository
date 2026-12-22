"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBroker } from "@/context/BrokerContext";
import { cn } from "@/lib/utils";
import { NAV_GROUPS, pageSupportsBroker } from "./nav-config";

interface Props {
  onNavigate?: () => void;
}

export function SidebarNavContent({ onNavigate }: Props) {
  const pathname = usePathname();
  const { selectedBroker, withBroker } = useBroker();

  return (
    <nav aria-label="Main" className="flex-1 space-y-4 overflow-y-auto p-2">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
            {group.title}
          </p>
          <ul className="space-y-0.5">
            {group.items.map(({ href, label, icon: Icon, brokers }) => {
              const active =
                pathname === href || pathname.startsWith(href + "/");
              const supported = pageSupportsBroker({ brokers }, selectedBroker);
              const base =
                "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors";
              return (
                <li key={href}>
                  {supported ? (
                    <Link
                      href={withBroker(href)}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        base,
                        active
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                          : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {label}
                    </Link>
                  ) : (
                    <span
                      aria-disabled="true"
                      title="Not available for this broker's exports"
                      className={cn(base, "cursor-not-allowed opacity-40")}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
