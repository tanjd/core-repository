"use client";

import { hasSession } from "@/lib/session";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const checkedRef = useRef(false);

  useEffect(() => {
    if (checkedRef.current) return;
    checkedRef.current = true;
    const loggedIn = hasSession();
    let isAdmin = false;
    if (loggedIn) {
      try {
        const stored = localStorage.getItem("bookshelf_user");
        const user = stored ? JSON.parse(stored) : null;
        isAdmin = user?.role === "admin";
      } catch {
        isAdmin = false;
      }
    }
    if (!loggedIn || !isAdmin) {
      router.push(loggedIn ? "/catalog" : "/login");
      return;
    }
    setChecked(true);
  }, [router]);

  if (!checked) return null;

  return <>{children}</>;
}
