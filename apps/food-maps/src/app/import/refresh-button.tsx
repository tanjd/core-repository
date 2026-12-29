"use client";

import { useActionState } from "react";
import { refreshAction, type ImportState } from "./actions";
import { Summary } from "./summary";

export function RefreshButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(
    refreshAction,
    {} as ImportState,
  );

  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="font-semibold text-accent disabled:opacity-50"
      >
        {pending ? "Refreshing..." : "Refresh"}
      </button>
      <Summary state={state} />
    </form>
  );
}
