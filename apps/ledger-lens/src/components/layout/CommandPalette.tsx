"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useBroker } from "@/context/BrokerContext";
import { useSymbols } from "@/hooks/useStatement";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { ALL_NAV_ITEMS, pageSupportsBroker } from "./nav-config";

interface Entry {
  key: string;
  label: string;
  hint: string;
  href: string;
}

/** Cmd/Ctrl-K: jump to a page or open a symbol. */
export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const router = useRouter();
  const { selectedBroker, withBroker } = useBroker();
  const { data: symbols = [] } = useSymbols();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const entries = useMemo<Entry[]>(() => {
    const q = query.trim().toLowerCase();
    const pages = ALL_NAV_ITEMS.filter((i) =>
      pageSupportsBroker(i, selectedBroker),
    ).map((i) => ({
      key: `page-${i.href}`,
      label: i.label,
      hint: "Page",
      href: withBroker(i.href),
    }));
    const syms = symbols.map((s) => ({
      key: `sym-${s}`,
      label: s,
      hint: "Symbol",
      href: withBroker(`/symbol/${encodeURIComponent(s)}`),
    }));
    const all = [...pages, ...syms];
    return (
      q ? all.filter((e) => e.label.toLowerCase().includes(q)) : pages
    ).slice(0, 12);
  }, [query, symbols, selectedBroker, withBroker]);

  function go(e: Entry) {
    onOpenChange(false);
    setQuery("");
    router.push(e.href);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-md" showCloseButton={false}>
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <DialogDescription className="sr-only">
          Jump to a page or symbol
        </DialogDescription>
        <div className="flex items-center gap-2 border-b px-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, entries.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter" && entries[active]) {
                go(entries[active]);
              }
            }}
            placeholder="Jump to a page or symbol…"
            aria-label="Jump to"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            className="h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <ul
          id="palette-list"
          role="listbox"
          className="max-h-72 overflow-y-auto p-1"
        >
          {entries.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">
              No matches.
            </li>
          )}
          {entries.map((e, i) => (
            <li
              key={e.key}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(e)}
              className={cn(
                "flex cursor-pointer items-center justify-between rounded px-3 py-2 text-sm",
                i === active && "bg-accent text-accent-foreground",
              )}
            >
              <span>{e.label}</span>
              <span className="text-xs text-muted-foreground">{e.hint}</span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
