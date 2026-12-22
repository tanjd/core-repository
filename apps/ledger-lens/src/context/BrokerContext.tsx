"use client";

import { createContext, useCallback, useContext, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { fetcher, BROKERS_URL } from "@/lib/api";

interface BrokerContextValue {
  brokerList: string[];
  /** null = all brokers. Lives in the URL (?broker=ibkr) so views can be bookmarked and shared. */
  selectedBroker: string | null;
  setSelectedBroker: (b: string | null) => void;
  /** Append the current broker filter to an in-app path. */
  withBroker: (href: string, broker?: string | null) => string;
}

const BrokerContext = createContext<BrokerContextValue>({
  brokerList: [],
  selectedBroker: null,
  setSelectedBroker: () => undefined,
  withBroker: (href) => href,
});

const STORAGE_KEY = "ledger-lens-broker";

export function BrokerProvider({ children }: { children: React.ReactNode }) {
  const { data: brokerList = [] } = useSWR<string[]>(BROKERS_URL, fetcher);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const urlBroker = params.get("broker");
  // Ignore a stale/unknown value once we know which brokers exist.
  const selectedBroker =
    urlBroker && (brokerList.length === 0 || brokerList.includes(urlBroker))
      ? urlBroker
      : null;

  const withBroker = useCallback(
    (href: string, broker: string | null = selectedBroker) => {
      const [path, query = ""] = href.split("?");
      const q = new URLSearchParams(query);
      if (broker) q.set("broker", broker);
      else q.delete("broker");
      const qs = q.toString();
      return qs ? `${path}?${qs}` : path;
    },
    [selectedBroker],
  );

  const setSelectedBroker = useCallback(
    (b: string | null) => {
      localStorage.setItem(STORAGE_KEY, b ?? "");
      router.replace(withBroker(pathname, b));
    },
    [router, pathname, withBroker],
  );

  // Restore the last choice when arriving on a URL that doesn't specify one.
  useEffect(() => {
    if (urlBroker || brokerList.length < 2) return;
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && brokerList.includes(saved)) {
      router.replace(withBroker(pathname, saved));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brokerList]);

  return (
    <BrokerContext.Provider
      value={{ brokerList, selectedBroker, setSelectedBroker, withBroker }}
    >
      {children}
    </BrokerContext.Provider>
  );
}

export function useBroker() {
  return useContext(BrokerContext);
}
