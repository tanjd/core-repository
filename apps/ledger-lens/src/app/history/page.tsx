"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmtUsd, fmtPct } from "@/lib/formatters";
import { revalidateAll, useUploadHistory } from "@/hooks/useStatement";
import { BACKUP_URL, reingestAll } from "@/lib/api";
import { ApiErrorState } from "@/components/layout/ApiErrorState";
import type { UploadLogItem } from "@/lib/types";

const BROKER_LABELS: Record<string, string> = {
  ibkr: "IBKR",
  moomoo: "Moomoo",
  unknown: "Unknown",
};

function countsLabel(item: UploadLogItem): string {
  const parts: string[] = [];
  if (item.trade_count > 0) parts.push(`${item.trade_count} trades`);
  if (item.position_count > 0) parts.push(`${item.position_count} positions`);
  if (item.deposit_count > 0) parts.push(`${item.deposit_count} deposits`);
  if (item.dividend_count > 0) parts.push(`${item.dividend_count} dividends`);
  return parts.join(" · ") || "—";
}

function formatUploadedAt(isoStr: string): string {
  const d = new Date(isoStr + "Z"); // treat as UTC
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function MaintenanceBar() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function onReingest() {
    setBusy(true);
    setMessage(null);
    try {
      const r = await reingestAll();
      const failed = Object.keys(r.failed).length;
      setMessage(
        `Re-ingested ${r.processed.length} file(s)` +
          (failed
            ? `; ${failed} failed: ${Object.keys(r.failed).join(", ")}`
            : ""),
      );
      revalidateAll();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Re-ingest failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="outline" size="sm">
        <a href={BACKUP_URL} download>
          <Download className="mr-1 h-4 w-4" />
          Download DB backup
        </a>
      </Button>
      <Button variant="outline" size="sm" onClick={onReingest} disabled={busy}>
        <RefreshCw className={`mr-1 h-4 w-4 ${busy ? "animate-spin" : ""}`} />
        Re-ingest all CSVs
      </Button>
      {message && (
        <span role="status" className="text-sm text-muted-foreground">
          {message}
        </span>
      )}
    </div>
  );
}

export default function HistoryPage() {
  const { data: logs, isLoading, error } = useUploadHistory();

  if (error) {
    return (
      <div className="space-y-6">
        <h1 className="text-xl font-semibold">Upload History</h1>
        <ApiErrorState error={error} />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-xl font-semibold">Upload History</h1>
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded" />
          ))}
        </div>
      </div>
    );
  }

  if (!logs || logs.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-xl font-semibold">Upload History</h1>
        <p className="text-muted-foreground">
          No uploads yet. Import a CSV to see the history here.
        </p>
        <MaintenanceBar />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Upload History</h1>
      <MaintenanceBar />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>File</TableHead>
              <TableHead>Broker</TableHead>
              <TableHead>Account</TableHead>
              <TableHead>Year</TableHead>
              <TableHead className="text-right">NAV</TableHead>
              <TableHead>Counts</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                  {formatUploadedAt(item.uploaded_at)}
                </TableCell>
                <TableCell
                  className="max-w-48 truncate text-sm font-mono"
                  title={item.filename}
                >
                  {item.filename}
                </TableCell>
                <TableCell className="text-sm">
                  {BROKER_LABELS[item.broker] ?? item.broker}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {item.account_id || "—"}
                </TableCell>
                <TableCell className="text-sm">
                  {item.year > 0 ? item.year : "—"}
                </TableCell>
                <TableCell className="text-right text-sm">
                  {item.nav_current > 0 ? (
                    <span>
                      {fmtUsd(item.nav_current)}
                      {item.twr_pct !== 0 && (
                        <span className="ml-1 text-xs text-muted-foreground">
                          {fmtPct(item.twr_pct)} TWR
                        </span>
                      )}
                    </span>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {item.status === "success" ? countsLabel(item) : "—"}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={item.source === "upload" ? "default" : "secondary"}
                  >
                    {item.source}
                  </Badge>
                </TableCell>
                <TableCell>
                  {item.status === "success" ? (
                    <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                  ) : (
                    <span title={item.error_msg ?? "Error"}>
                      <AlertCircle className="h-4 w-4 text-destructive" />
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
