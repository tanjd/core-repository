import { redirect } from "next/navigation";

// P&L Analysis was folded into the "P&L & Tax" page (its "IBKR statement" tab).
export default async function PerformancePage({
  searchParams,
}: {
  searchParams: Promise<{ broker?: string }>;
}) {
  const { broker } = await searchParams;
  redirect(
    `/tax?tab=statement${broker ? `&broker=${encodeURIComponent(broker)}` : ""}`,
  );
}
