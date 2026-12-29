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
        <nav className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-3">
          <Link href="/" className="mr-auto text-xl font-bold">
            Food Maps
          </Link>
          <Link href="/import" className="text-sm text-muted">
            Manage lists
          </Link>
          <AddList />
        </nav>
        <div className="mx-auto max-w-3xl px-4 pb-10">{children}</div>
      </body>
    </html>
  );
}
