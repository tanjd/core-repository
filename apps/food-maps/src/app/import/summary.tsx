import type { ImportState } from "./actions";

export function Summary({ state }: { state: ImportState }) {
  if (state.error) {
    return (
      <p
        role="alert"
        className="mt-3 rounded-xl border border-accent p-3 text-accent"
      >
        {state.error}
      </p>
    );
  }
  if (!state.result) return null;
  const { added, updated, skipped, removed } = state.result;
  return (
    <p role="status" className="mt-3 rounded-xl border border-line p-3">
      {added} added, {updated} updated, {skipped} unchanged, {removed} removed
      from the list.
    </p>
  );
}
