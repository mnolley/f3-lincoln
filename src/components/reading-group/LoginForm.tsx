"use client";

import { useActionState } from "react";
import { loginAdmin } from "@/app/2nd-f/admin/actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAdmin, undefined);

  return (
    <div className="mx-auto max-w-md">
      <div className="card-panel p-6 sm:p-8">
        <p className="section-label">Restricted</p>
        <h2 className="mt-2 font-display text-xl font-bold uppercase text-white">
          2nd F Admin
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          Reading Group calendar and book poll. Enter the password to continue.
        </p>
        <form action={formAction} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="reading-group-password"
              className="mb-1.5 block font-display text-xs font-bold uppercase tracking-wide text-ink-dim"
            >
              Password
            </label>
            <input
              id="reading-group-password"
              name="password"
              type="password"
              autoComplete="current-password"
              className="field-input"
              placeholder="•••••"
              required
            />
          </div>
          {state?.error ? (
            <p className="text-sm text-f3-red" role="alert">
              {state.error}
            </p>
          ) : null}
          <button type="submit" className="btn btn-primary w-full" disabled={pending}>
            {pending ? "Unlocking…" : "Unlock"}
          </button>
        </form>
      </div>
    </div>
  );
}
