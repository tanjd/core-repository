import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Suspense } from "react";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import "./globals.css";
import { YearProvider } from "@/context/YearContext";
import { PrivacyProvider } from "@/context/PrivacyContext";
import { BrokerProvider } from "@/context/BrokerContext";
import { CurrencyProvider } from "@/context/CurrencyContext";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { PrivacyWrapper } from "@/components/layout/PrivacyWrapper";
import { MobileSidebar } from "@/components/layout/MobileSidebar";
import { PageGuard } from "@/components/layout/PageGuard";
import { YtdBanner } from "@/components/layout/YtdBanner";
import { CurrencyNote } from "@/components/layout/CurrencyNote";
import { MobileNavProvider } from "@/context/MobileNavContext";

const geist = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Ledger Lens",
  description: "Personal IBKR portfolio analysis dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geist.variable} font-sans antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <YearProvider>
            <Suspense>
              <BrokerProvider>
                <PrivacyProvider>
                  <CurrencyProvider>
                    <MobileNavProvider>
                      <div className="flex h-screen overflow-hidden">
                        <MobileSidebar />
                        <Sidebar />
                        <div className="flex flex-1 flex-col overflow-hidden">
                          <TopBar />
                          <PrivacyWrapper>
                            <main className="flex-1 overflow-y-auto p-3 md:p-6">
                              <YtdBanner />
                              <CurrencyNote />
                              <PageGuard>{children}</PageGuard>
                            </main>
                          </PrivacyWrapper>
                        </div>
                      </div>
                      <Toaster richColors position="bottom-right" />
                    </MobileNavProvider>
                  </CurrencyProvider>
                </PrivacyProvider>
              </BrokerProvider>
            </Suspense>
          </YearProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
