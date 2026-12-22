import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type ProvenanceKind = "reported" | "estimated" | "computed";

const COPY: Record<ProvenanceKind, { label: string; hint: string }> = {
  reported: {
    label: "reported",
    hint: "Taken directly from the broker's statement",
  },
  estimated: {
    label: "estimated",
    hint: "Rebuilt from an approximate export (e.g. Moomoo) — treat as a rough figure",
  },
  computed: {
    label: "computed",
    hint: "Calculated by Ledger Lens from imported records",
  },
};

/** Where a number came from. Only "estimated" is loud; the others stay quiet. */
export function Provenance({
  kind,
  className,
}: {
  kind: ProvenanceKind;
  className?: string;
}) {
  const { label, hint } = COPY[kind];
  return (
    <Badge
      variant={kind === "estimated" ? "secondary" : "outline"}
      title={hint}
      className={cn(
        "px-1.5 py-0 text-[10px] font-normal",
        kind !== "estimated" && "text-muted-foreground",
        kind === "estimated" &&
          "bg-amber-500/15 text-amber-700 dark:text-amber-400",
        className,
      )}
    >
      {label}
    </Badge>
  );
}

/** Brokers whose exports are approximate. */
export const ESTIMATED_BROKERS = new Set(["moomoo"]);

export function brokerProvenance(broker: string): ProvenanceKind {
  return ESTIMATED_BROKERS.has(broker) ? "estimated" : "reported";
}
