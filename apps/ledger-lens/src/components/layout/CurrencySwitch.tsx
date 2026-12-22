"use client";

import { useCurrency } from "@/context/CurrencyContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Hidden until a statement has printed at least one exchange rate to convert with. */
export function CurrencySwitch() {
  const { currency, setCurrency, options } = useCurrency();
  if (options.length < 2) return null;
  return (
    <Select value={currency} onValueChange={setCurrency}>
      <SelectTrigger
        className="h-8 w-[4.5rem] text-sm"
        aria-label="Display currency"
        title="Show USD amounts in another currency"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((c) => (
          <SelectItem key={c} value={c}>
            {c}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
