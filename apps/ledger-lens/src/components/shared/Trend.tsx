import { cn } from "@/lib/utils";
import { pnlColor, trendArrow } from "@/lib/formatters";

/** A gain/loss value with colour *and* an arrow, so colour isn't the only signal. */
export function Trend({
  value,
  children,
  className,
}: {
  value: number;
  children: React.ReactNode;
  className?: string;
}) {
  const arrow = trendArrow(value);
  return (
    <span className={cn("whitespace-nowrap", pnlColor(value), className)}>
      {arrow && (
        <span
          aria-label={value > 0 ? "up" : "down"}
          role="img"
          className="mr-1 text-[0.7em] align-[0.1em]"
        >
          {arrow}
        </span>
      )}
      {children}
    </span>
  );
}
