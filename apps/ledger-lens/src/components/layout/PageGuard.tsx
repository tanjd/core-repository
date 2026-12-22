"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBroker } from "@/context/BrokerContext";
import { ALL_NAV_ITEMS, BROKER_LABELS, pageSupportsBroker } from "./nav-config";

/** Replaces a page with an explanation when the selected broker's exports can't feed it. */
export function PageGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { selectedBroker, withBroker } = useBroker();
  const item = ALL_NAV_ITEMS.find(
    (i) => pathname === i.href || pathname.startsWith(i.href + "/"),
  );

  if (item && !pageSupportsBroker(item, selectedBroker)) {
    const label = BROKER_LABELS[selectedBroker ?? ""] ?? selectedBroker;
    return (
      <div className="mx-auto max-w-md space-y-3 py-16 text-center">
        <h1 className="text-lg font-semibold">
          {item.label} isn&apos;t available for {label}
        </h1>
        <p className="text-sm text-muted-foreground">
          {label} exports don&apos;t include the data this page is built from (
          {item.brokers?.map((b) => BROKER_LABELS[b] ?? b).join(", ")} only).
        </p>
        <Link
          href={withBroker(pathname, null)}
          className="inline-block rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
        >
          Show all brokers
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}
