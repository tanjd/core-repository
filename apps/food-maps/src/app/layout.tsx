import "@fontsource-variable/bricolage-grotesque";
import Link from "next/link";
import { AddList } from "../components/add-list";
import "./global.css";

export const metadata = {
  title: "Food Maps",
  description: "My personal food location maps from Google Maps",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      {/* Extensions such as Grammarly add attributes to <body> before React
          loads. This ignores mismatches on this element only. */}
      <body className="min-h-screen" suppressHydrationWarning>
        <nav className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link
            href="/"
            className="font-display text-xl font-extrabold tracking-tight"
          >
            food<span className="text-accent">maps</span>
          </Link>
          <Link
            href="/import"
            className="rounded-full border border-line px-4 py-1.5 text-sm text-muted"
          >
            Manage lists
          </Link>
        </nav>
        {/* Bottom padding keeps the floating add button off the content. */}
        <div className="mx-auto max-w-3xl px-5 pb-28">{children}</div>
        <AddList />
      </body>
    </html>
  );
}
