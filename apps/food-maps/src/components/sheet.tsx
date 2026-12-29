"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";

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
      className="fixed inset-x-0 top-auto bottom-0 m-0 mx-auto max-h-[85dvh] w-full max-w-lg overflow-y-auto animate-rise rounded-t-[2rem] bg-card p-0 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm sm:top-0 sm:m-auto sm:rounded-[2rem]"
    >
      <div className="px-6 pt-3 pb-7">
        <div
          aria-hidden="true"
          className="mx-auto mb-4 h-1 w-10 rounded-full bg-line sm:hidden"
        />
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 className="text-3xl leading-tight font-extrabold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full bg-page p-2 text-muted"
          >
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
