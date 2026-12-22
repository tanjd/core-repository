"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useYear } from "@/context/YearContext";
import { useBroker } from "@/context/BrokerContext";
import { useRealized, useWithholding } from "@/hooks/useStatement";
import { RealizedPnlSection } from "@/components/tax/RealizedPnlSection";
import { WithholdingSection } from "@/components/tax/WithholdingSection";
import { StatementPnl } from "@/components/performance/StatementPnl";
import { ApiErrorState } from "@/components/layout/ApiErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";

const TABS = ["realized", "withholding", "statement"] as const;
type Tab = (typeof TABS)[number];

export default function TaxPage() {
  const { selectedYear } = useYear();
  const { selectedBroker } = useBroker();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [allYears, setAllYears] = useState(false);
  const year = allYears ? null : selectedYear;

  const realized = useRealized(year, selectedBroker);
  const withholding = useWithholding(year, selectedBroker);

  // The IBKR statement views (per-symbol P&L, mark-to-market, corporate actions) only exist for
  // IBKR exports, so the tab hides when Moomoo alone is selected.
  const statementAvailable = selectedBroker !== "moomoo";
  const requested = params.get("tab") as Tab | null;
  const tab: Tab =
    requested &&
    TABS.includes(requested) &&
    (requested !== "statement" || statementAvailable)
      ? requested
      : "realized";

  function setTab(next: string) {
    const q = new URLSearchParams(params);
    q.set("tab", next);
    router.replace(`${pathname}?${q.toString()}`);
  }

  const error = realized.error ?? withholding.error;
  if (error) return <ApiErrorState error={error} />;

  const periodAware = tab !== "statement";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">
          P&amp;L &amp; Tax —{" "}
          {periodAware && allYears ? "all years" : (selectedYear ?? "…")}
        </h1>
        {periodAware && (
          <div className="flex gap-1" role="group" aria-label="Period">
            <Button
              size="sm"
              variant={allYears ? "outline" : "default"}
              onClick={() => setAllYears(false)}
            >
              Selected year
            </Button>
            <Button
              size="sm"
              variant={allYears ? "default" : "outline"}
              onClick={() => setAllYears(true)}
            >
              All years
            </Button>
          </div>
        )}
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="max-w-full overflow-x-auto">
          <TabsTrigger value="realized">Realized gains</TabsTrigger>
          <TabsTrigger value="withholding">Dividend withholding</TabsTrigger>
          {statementAvailable && (
            <TabsTrigger value="statement">IBKR statement P&amp;L</TabsTrigger>
          )}
        </TabsList>
        <TabsContent value="realized" className="pt-4">
          {realized.isLoading || !realized.data ? (
            <Skeleton className="h-64 w-full rounded-lg" />
          ) : (
            <RealizedPnlSection data={realized.data} allYears={allYears} />
          )}
        </TabsContent>
        <TabsContent value="withholding" className="pt-4">
          {withholding.isLoading || !withholding.data ? (
            <Skeleton className="h-64 w-full rounded-lg" />
          ) : (
            <WithholdingSection data={withholding.data} />
          )}
        </TabsContent>
        {statementAvailable && (
          <TabsContent value="statement" className="pt-4">
            <StatementPnl />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
