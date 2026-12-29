"use client";

import Link from "next/link";
import { useActionState } from "react";
import { importAction, type ImportState } from "./actions";
import { Summary } from "./summary";

const input = "w-full min-w-0 rounded-2xl border border-line bg-page p-3";
const button =
  "rounded-full bg-accent px-4 py-3 font-semibold text-page disabled:opacity-50";

export function ImportForm({ onNavigate }: { onNavigate: () => void }) {
  const [state, action, pending] = useActionState(
    importAction,
    {} as ImportState,
  );
  const { preview, url } = state;

  return (
    <section>
      <p className="mb-3 text-sm text-muted">
        In Google Maps, share a list by link and paste it here.
      </p>
      <form action={action} className="flex gap-2">
        <input type="hidden" name="intent" value="preview" />
        <input
          name="url"
          type="url"
          required
          defaultValue={url}
          aria-label="Google Maps list link"
          placeholder="https://maps.app.goo.gl/..."
          className={input}
        />
        <button type="submit" disabled={pending} className={button}>
          Preview
        </button>
      </form>

      <Summary state={state} />
      {state.href && (
        <Link
          href={state.href}
          onClick={onNavigate}
          className="mt-3 block font-semibold text-accent"
        >
          See these places ›
        </Link>
      )}

      {preview && url && (
        // The key resets the suggested city and country for each new preview.
        <form key={url} action={action} className="mt-6">
          <input type="hidden" name="intent" value="import" />
          <input type="hidden" name="url" value={url} />
          <h2 className="mb-3 text-xl font-semibold">
            {preview.title} ({preview.places.length} places)
          </h2>
          <ul className="mb-4 divide-y divide-line">
            {preview.places.map((place, i) => (
              <li key={i} className="py-2">
                <span className="font-medium">{place.name}</span>{" "}
                <span className="text-sm text-muted">
                  {place.status === "new" ? "new" : "already saved"}
                </span>
                <div className="text-sm text-muted">{place.address}</div>
              </li>
            ))}
          </ul>
          <div className="mb-4 flex gap-2">
            <label className="flex-1">
              City
              <input
                name="city"
                required
                defaultValue={preview.city}
                className={input}
              />
            </label>
            <label className="flex-1">
              Country
              <input
                name="country"
                required
                defaultValue={preview.country}
                className={input}
              />
            </label>
          </div>
          <button type="submit" disabled={pending} className={button}>
            {pending ? "Working..." : "Import"}
          </button>
        </form>
      )}
    </section>
  );
}
