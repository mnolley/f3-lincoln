"use client";

import { useActionState, useEffect } from "react";
import { saveMeetingAction } from "@/app/2nd-f/admin/actions";
import type { Meeting } from "@/lib/reading-group/types";

export function MeetingForm({
  meeting,
  onSaved,
}: {
  meeting?: Meeting | null;
  onSaved?: () => void;
}) {
  const [state, formAction, pending] = useActionState(saveMeetingAction, undefined);

  useEffect(() => {
    if (state?.ok) onSaved?.();
  }, [state, onSaved]);

  return (
    <form action={formAction} className="space-y-4">
      {meeting?.id ? <input type="hidden" name="id" value={meeting.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" htmlFor="date">
          <input
            id="date"
            name="date"
            type="date"
            required
            className="field-input"
            defaultValue={meeting?.date ?? ""}
          />
        </Field>
        <Field label="Book Q (host)" htmlFor="bookQ">
          <input
            id="bookQ"
            name="bookQ"
            className="field-input"
            defaultValue={meeting?.bookQ ?? ""}
            placeholder="F3 name"
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Book title" htmlFor="bookTitle">
          <input
            id="bookTitle"
            name="bookTitle"
            required
            className="field-input"
            defaultValue={meeting?.bookTitle ?? ""}
          />
        </Field>
        <Field label="Book author" htmlFor="bookAuthor">
          <input
            id="bookAuthor"
            name="bookAuthor"
            className="field-input"
            defaultValue={meeting?.bookAuthor ?? ""}
          />
        </Field>
      </div>

      <Field label="Location" htmlFor="location">
        <input
          id="location"
          name="location"
          className="field-input"
          defaultValue={meeting?.location ?? ""}
          placeholder="Venue + address"
        />
      </Field>

      <Field label="Cover image URL (optional)" htmlFor="coverImage">
        <input
          id="coverImage"
          name="coverImage"
          type="url"
          className="field-input"
          defaultValue={meeting?.coverImage ?? ""}
          placeholder="https://…"
        />
      </Field>

      <Field label="Background for the month" htmlFor="background">
        <textarea
          id="background"
          name="background"
          className="field-input"
          defaultValue={meeting?.background ?? ""}
          placeholder="Theme, why this book, what to bring…"
        />
      </Field>

      <label className="flex items-center gap-3 text-sm text-ink-muted">
        <input
          type="checkbox"
          name="isFeatured"
          defaultChecked={meeting?.isFeatured ?? false}
          className="h-4 w-4 accent-red-600"
        />
        Featured / This Month’s Book
      </label>

      {state?.error ? (
        <p className="text-sm text-f3-red" role="alert">
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <p className="text-sm text-ink-muted" role="status">
          Meeting saved.
        </p>
      ) : null}

      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Saving…" : meeting ? "Update meeting" : "Add meeting"}
      </button>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block font-display text-xs font-bold uppercase tracking-wide text-ink-dim"
      >
        {label}
      </label>
      {children}
    </div>
  );
}
