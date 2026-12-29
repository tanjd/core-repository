"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** A modal that rises from the bottom on phones and is centred on desktops. */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      // A click on the backdrop targets the dialog itself.
      onClick={(event) => event.target === ref.current && onClose()}
      className="fixed inset-x-0 top-auto bottom-0 m-0 mx-auto max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-card p-0 backdrop:bg-black/50 sm:top-0 sm:m-auto sm:rounded-3xl"
    >
      <div className="p-5">
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 className="text-2xl font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full px-3 py-1 text-xl text-muted"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
