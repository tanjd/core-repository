import { FileUp, LineChart, ShieldCheck } from "lucide-react";
import { UploadDialog } from "@/components/layout/UploadDialog";

const STEPS = [
  {
    icon: FileUp,
    title: "1. Export your statements",
    body: "IBKR: an Activity statement as CSV. Moomoo: order history and positions as CSV. Keep the file names the broker gave them.",
  },
  {
    icon: ShieldCheck,
    title: "2. Import them here",
    body: "Drop the files in. You'll see a preview — broker, year, whether it replaces something — before anything is saved.",
  },
  {
    icon: LineChart,
    title: "3. Read your portfolio",
    body: "Returns, holdings, risk and realized gains appear. Anything derived from Moomoo is marked “estimated”.",
  },
];

/** Shown instead of an empty dashboard when nothing has been imported yet. */
export function FirstRun() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center gap-8 py-12 text-center">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Welcome to Ledger Lens</h1>
        <p className="text-muted-foreground">
          Import a broker statement to get started. Your data stays on your own
          server.
        </p>
      </div>
      <ol className="grid gap-4 text-left sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, body }) => (
          <li key={title} className="rounded-lg border p-4">
            <Icon className="mb-2 h-5 w-5 text-muted-foreground" />
            <h2 className="mb-1 text-sm font-semibold">{title}</h2>
            <p className="text-sm text-muted-foreground">{body}</p>
          </li>
        ))}
      </ol>
      <UploadDialog />
    </div>
  );
}
