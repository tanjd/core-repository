"use client";

import { useState } from "react";
import { ImportForm } from "../app/import/import-form";
import { Sheet } from "./sheet";

export function AddList() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Add a list"
        className="h-10 w-10 rounded-full bg-accent text-2xl leading-none text-page"
      >
        +
      </button>
      {open && (
        <Sheet title="Add a list" onClose={() => setOpen(false)}>
          <ImportForm onNavigate={() => setOpen(false)} />
        </Sheet>
      )}
    </>
  );
}
