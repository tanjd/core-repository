"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Search,
} from "lucide-react";
import {
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface Column<T> {
  id: string;
  header: string;
  /** What to render in the cell. */
  cell: (row: T) => React.ReactNode;
  /** Plain value used for sorting and CSV export. Omit to make the column unsortable. */
  value?: (row: T) => string | number | null;
  align?: "right";
  /** Hide this column below the md breakpoint (it still appears on the mobile card). */
  desktopOnly?: boolean;
  /** Footer cell (e.g. a total). */
  footer?: React.ReactNode;
}

interface Props<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T, index: number) => string;
  /** Enables the search box; return the text to match against. */
  searchText?: (row: T) => string;
  searchPlaceholder?: string;
  defaultSort?: { id: string; dir: "asc" | "desc" };
  /** Enables the "Export CSV" button; used as the download file name (without .csv). */
  csvName?: string;
  /** Tailwind max-height class; the header sticks while the body scrolls. */
  maxHeight?: string;
  emptyMessage?: string;
  /** Aria label for the table. */
  label: string;
}

function csvCell(v: string | number | null): string {
  if (v === null) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  searchText,
  searchPlaceholder = "Search…",
  defaultSort,
  csvName,
  maxHeight = "max-h-[70vh]",
  emptyMessage = "Nothing to show.",
  label,
}: Props<T>) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState(defaultSort ?? null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out =
      q && searchText
        ? rows.filter((r) => searchText(r).toLowerCase().includes(q))
        : rows;
    const col = sort && columns.find((c) => c.id === sort.id);
    if (col?.value && sort) {
      const get = col.value;
      const dir = sort.dir === "asc" ? 1 : -1;
      out = [...out].sort((a, b) => {
        const av = get(a);
        const bv = get(b);
        if (av === bv) return 0;
        if (av === null) return 1; // nulls always last
        if (bv === null) return -1;
        return (
          (typeof av === "string" && typeof bv === "string"
            ? av.localeCompare(bv)
            : Number(av) - Number(bv)) * dir
        );
      });
    }
    return out;
  }, [rows, columns, query, searchText, sort]);

  function toggleSort(id: string) {
    setSort((cur) =>
      cur?.id === id
        ? { id, dir: cur.dir === "asc" ? "desc" : "asc" }
        : { id, dir: "desc" },
    );
  }

  function exportCsv() {
    const cols = columns.filter((c) => c.value);
    const lines = [
      cols.map((c) => csvCell(c.header)).join(","),
      ...visible.map((r) => cols.map((c) => csvCell(c.value!(r))).join(",")),
    ];
    const blob = new Blob([lines.join("\n") + "\n"], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${csvName ?? "export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const hasFooter = columns.some((c) => c.footer !== undefined);
  const [primary, ...rest] = columns;

  return (
    <div className="space-y-2">
      {(searchText || csvName) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {searchText ? (
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-2 top-2 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={`Search ${label}`}
                className="h-8 pl-8"
              />
            </div>
          ) : (
            <span />
          )}
          {csvName && (
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              onClick={exportCsv}
              disabled={visible.length === 0}
            >
              <Download className="mr-1 h-4 w-4" />
              Export CSV
            </Button>
          )}
        </div>
      )}

      {visible.length === 0 ? (
        <p className="rounded-md border py-8 text-center text-sm text-muted-foreground">
          {query ? `No matches for “${query}”.` : emptyMessage}
        </p>
      ) : (
        <>
          {/* Desktop / tablet: real table with a sticky header */}
          <div
            className={cn(
              "hidden overflow-auto rounded-md border md:block",
              maxHeight,
            )}
          >
            <table
              aria-label={label}
              className="w-full caption-bottom text-sm tabular-nums"
            >
              <TableHeader className="sticky top-0 z-10 bg-background shadow-[0_1px_0_var(--border)]">
                <TableRow>
                  {columns.map((c) => {
                    const active = sort?.id === c.id;
                    return (
                      <TableHead
                        key={c.id}
                        className={cn(c.align === "right" && "text-right")}
                        aria-sort={
                          active
                            ? sort!.dir === "asc"
                              ? "ascending"
                              : "descending"
                            : undefined
                        }
                      >
                        {c.value ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(c.id)}
                            className={cn(
                              "inline-flex items-center gap-1 text-xs font-medium hover:text-foreground",
                              c.align === "right" && "flex-row-reverse",
                              active
                                ? "text-foreground"
                                : "text-muted-foreground",
                            )}
                          >
                            {c.header}
                            {active ? (
                              sort!.dir === "asc" ? (
                                <ArrowUp className="h-3 w-3" />
                              ) : (
                                <ArrowDown className="h-3 w-3" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3 w-3 opacity-50" />
                            )}
                          </button>
                        ) : (
                          c.header
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((r, i) => (
                  <TableRow key={rowKey(r, i)}>
                    {columns.map((c) => (
                      <TableCell
                        key={c.id}
                        className={cn(
                          c.align === "right" && "text-right font-mono",
                        )}
                      >
                        {c.cell(r)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
              {hasFooter && (
                <TableFooter className="sticky bottom-0 bg-background">
                  <TableRow>
                    {columns.map((c) => (
                      <TableCell
                        key={c.id}
                        className={cn(
                          "font-semibold",
                          c.align === "right" && "text-right font-mono",
                        )}
                      >
                        {c.footer}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableFooter>
              )}
            </table>
          </div>

          {/* Phone: one card per row instead of sideways scrolling */}
          <ul aria-label={`${label} (list)`} className="space-y-2 md:hidden">
            {visible.map((r, i) => (
              <li key={rowKey(r, i)} className="rounded-md border p-3 text-sm">
                <div className="mb-1 font-medium">{primary.cell(r)}</div>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
                  {rest.map((c) => (
                    <div key={c.id} className="flex flex-col">
                      <dt className="text-[11px] text-muted-foreground">
                        {c.header}
                      </dt>
                      <dd className="font-mono tabular-nums">{c.cell(r)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
            {hasFooter && (
              <li className="rounded-md border bg-muted/40 p-3 text-sm font-semibold">
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
                  {columns
                    .filter((c) => c.footer !== undefined && c.footer !== "")
                    .map((c) => (
                      <div key={c.id} className="flex flex-col">
                        <dt className="text-[11px] font-normal text-muted-foreground">
                          {c.footer && c.id === primary.id ? "Total" : c.header}
                        </dt>
                        <dd className="font-mono">{c.footer}</dd>
                      </div>
                    ))}
                </dl>
              </li>
            )}
          </ul>
        </>
      )}
    </div>
  );
}
