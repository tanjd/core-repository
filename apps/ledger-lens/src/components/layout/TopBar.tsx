"use client";

import { Eye, EyeOff, Menu, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useYear } from "@/context/YearContext";
import { usePrivacy } from "@/context/PrivacyContext";
import { useMobileNav } from "@/context/MobileNavContext";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UploadDialog } from "./UploadDialog";
import { BrokerSwitch } from "./BrokerSwitch";
import { CommandPalette } from "./CommandPalette";
import { DataFreshness } from "./DataFreshness";
import { CurrencySwitch } from "./CurrencySwitch";
import { ThemeToggle } from "./ThemeToggle";

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return (
    !!el &&
    (el.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))
  );
}

export function TopBar() {
  const { years, selectedYear, setSelectedYear } = useYear();
  const { privacyMode, togglePrivacyMode } = usePrivacy();
  const { openNav } = useMobileNav();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      } else if (e.shiftKey && e.key === "P" && !isTyping(e.target)) {
        togglePrivacyMode();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePrivacyMode]);

  return (
    <>
      <header className="flex h-14 items-center justify-between gap-2 border-b px-3 md:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <button
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground md:hidden"
            onClick={openNav}
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden md:block">
            <BrokerSwitch />
          </div>
          <div className="hidden md:block">
            <DataFreshness />
          </div>
        </div>
        <div className="flex items-center gap-1.5 md:gap-2">
          <Button
            variant="outline"
            size="sm"
            className="hidden h-8 gap-2 text-muted-foreground md:inline-flex"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open command palette"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="text-xs">Jump to…</span>
            <kbd className="rounded border bg-muted px-1 text-[10px]">⌘K</kbd>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 md:hidden"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open command palette"
          >
            <Search className="h-4 w-4 text-muted-foreground" />
          </Button>
          {years.length > 0 && (
            <Select
              value={selectedYear?.toString() ?? ""}
              onValueChange={(v) => setSelectedYear(Number(v))}
            >
              <SelectTrigger className="h-8 w-24 text-sm" aria-label="Year">
                <SelectValue placeholder="Year" />
              </SelectTrigger>
              <SelectContent>
                {[...years]
                  .sort((a, b) => b - a)
                  .map((y) => (
                    <SelectItem key={y} value={y.toString()}>
                      {y}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          )}
          <CurrencySwitch />
          <ThemeToggle />
          <Button
            variant={privacyMode ? "secondary" : "ghost"}
            size="icon"
            className="h-8 w-8"
            onClick={togglePrivacyMode}
            aria-pressed={privacyMode}
            title={`${privacyMode ? "Show" : "Hide"} values (Shift+P)`}
            aria-label={privacyMode ? "Show values" : "Hide values"}
          >
            {privacyMode ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4 text-muted-foreground" />
            )}
          </Button>
          <UploadDialog />
        </div>
        <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      </header>
      {/* Phones: the broker switch and freshness get their own row instead of crowding the header. */}
      <div className="flex items-center justify-between gap-2 border-b px-3 py-1.5 md:hidden">
        <BrokerSwitch />
        <DataFreshness />
      </div>
    </>
  );
}
