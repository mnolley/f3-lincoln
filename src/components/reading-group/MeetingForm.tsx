"use client";

import { useActionState, useEffect, useState } from "react";
import { saveMeetingAction } from "@/app/2nd-f/admin/actions";
import { currentYearMonth } from "@/lib/reading-group/dates";
import type { Meeting } from "@/lib/reading-group/types";

export function MeetingForm({
  meeting,
  onSaved,
}: {
  meeting?: Meeting | null;
  onSaved?: () => void;
}) {
  const [state, formAction, pending] = useActionState(saveMeetingAction, undefined);
  const [coverPreview, setCoverPreview] = useState(meeting?.coverImage ?? "");

  useEffect(() => {
    if (state?.ok) onSaved?.();
  }, [state, onSaved]);

  return (
    <form action={formAction} className="space-y-4">
      {meeting?.id ? <input type="hidden" name="id" value={meeting.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Month" htmlFor="month">
          <input
            id="month"
            name="month"
            type="month"
            required
            className="field-input"
            defaultValue={meeting?.month || currentYearMonth()}
          />
        </Field>
        <Field label="Meetup date (optional)" htmlFor="date">
          <input
            id="date"
            name="date"
            type="date"
            className="field-input"
            defaultValue={meeting?.date ?? ""}
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Book title (optional)" htmlFor="bookTitle">
          <input
            id="bookTitle"
            name="bookTitle"
            className="field-input"
            defaultValue={meeting?.bookTitle ?? ""}
            placeholder="TBD"
          />
        </Field>
        <Field label="Book author (optional)" htmlFor="bookAuthor">
          <input
            id="bookAuthor"
            name="bookAuthor"
            className="field-input"
            defaultValue={meeting?.bookAuthor ?? ""}
          />
        </Field>
      </div>

      <Field label="Type (optional)" htmlFor="bookType">
        <select
          id="bookType"
          name="bookType"
          className="field-input"
          defaultValue={meeting?.bookType ?? ""}
        >
          <option value="">—</option>
          <option value="Fiction">Fiction</option>
          <option value="Nonfiction">Nonfiction</option>
        </select>
      </Field>

      <Field label="Book Q / host (optional)" htmlFor="bookQ">
        <input
          id="bookQ"
          name="bookQ"
          className="field-input"
          defaultValue={meeting?.bookQ ?? ""}
          placeholder="F3 name"
        />
      </Field>

      <Field label="Location (admin only — not shown publicly)" htmlFor="location">
        <input
          id="location"
          name="location"
          className="field-input"
          defaultValue={meeting?.location ?? ""}
          placeholder="Venue — kept private"
        />
      </Field>

      <div>
        <Field label="Cover image (optional)" htmlFor="coverFile">
          <input
            id="coverFile"
            name="coverFile"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="field-input py-2 file:mr-3 file:rounded file:border-0 file:bg-f3-red file:px-3 file:py-1.5 file:font-display file:text-xs file:font-bold file:uppercase file:text-white"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setCoverPreview(URL.createObjectURL(file));
            }}
          />
        </Field>
        <input type="hidden" name="coverImage" value={meeting?.coverImage ?? ""} />
        <p className="mt-1 text-xs text-ink-dim">JPG, PNG, WebP, or GIF · 5 MB max</p>
        {coverPreview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverPreview}
            alt="Cover preview"
            className="mt-3 h-32 w-auto object-contain"
          />
        ) : null}
        {meeting?.coverImage ? (
          <label className="mt-3 flex items-center gap-3 text-sm text-ink-muted">
            <input type="checkbox" name="clearCover" className="h-4 w-4 accent-red-600" />
            Remove current cover
          </label>
        ) : null}
      </div>

      <Field label="Background for the month (optional)" htmlFor="background">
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

      <label className="flex items-center gap-3 text-sm text-ink-muted">
        <input
          type="checkbox"
          name="isComplete"
          defaultChecked={meeting?.isComplete ?? false}
          className="h-4 w-4 accent-red-600"
        />
        Complete — move to Past books
      </label>

      {state?.error ? (
        <p className="text-sm text-f3-red" role="alert">
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <p className="text-sm text-ink-muted" role="status">
          Entry saved.
        </p>
      ) : null}

      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Saving…" : meeting ? "Update entry" : "Add entry"}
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
