"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { ImportForm } from "../app/import/import-form";
import { PlusIcon } from "./icons";
import { Sheet } from "./sheet";

export function AddList() {
  const [open, setOpen] = useState(false);
  // On a city page the floating button would cover the places.
  const hidden = usePathname().startsWith("/locations");
  return (
    <>
      <button
        hidden={hidden}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Add a list"
        className={`fixed right-5 bottom-6 z-10 ${hidden ? "hidden" : "flex"} items-center gap-2 rounded-full bg-ink px-5 py-4 font-semibold text-page shadow-xl shadow-black/25`}
      >
        <PlusIcon />
        Add list
      </button>
      {open && (
        <Sheet title="Add a list" onClose={() => setOpen(false)}>
          <ImportForm onNavigate={() => setOpen(false)} />
        </Sheet>
      )}
    </>
  );
}
