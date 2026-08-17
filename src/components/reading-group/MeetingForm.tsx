"use client";

import { useActionState, useEffect, useRef, useState } from "react";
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
  const formRef = useRef<HTMLFormElement>(null);
  const [coverStatus, setCoverStatus] = useState("");
  const [findingCover, setFindingCover] = useState(false);
  const [coverPreview, setCoverPreview] = useState(meeting?.coverImage ?? "");

  useEffect(() => {
    if (state?.ok) onSaved?.();
  }, [state, onSaved]);

  async function findCover() {
    const form = formRef.current;
    if (!form) return;
    const title = String(new FormData(form).get("bookTitle") ?? "").trim();
    const author = String(new FormData(form).get("bookAuthor") ?? "").trim();
    if (!title) {
      setCoverStatus("Enter a book title first.");
      return;
    }
    setFindingCover(true);
    setCoverStatus("Searching for a cover…");
    try {
      const params = new URLSearchParams({ title, author });
      const res = await fetch(`/api/2nd-f/cover?${params}`);
      const data = (await res.json()) as { url?: string | null; error?: string };
      const input = form.elements.namedItem("coverImage");
      if (data.url && input instanceof HTMLInputElement) {
        input.value = data.url;
        setCoverPreview(data.url);
        setCoverStatus("Cover found.");
      } else {
        setCoverStatus(data.error || "No cover found.");
      }
    } catch {
      setCoverStatus("Cover lookup failed. Try again in a moment.");
    } finally {
      setFindingCover(false);
    }
  }

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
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
        <Field label="Cover image URL (optional)" htmlFor="coverImage">
          <input
            id="coverImage"
            name="coverImage"
            className="field-input"
            defaultValue={meeting?.coverImage ?? ""}
            placeholder="Leave blank and click Find cover"
            onChange={(e) => setCoverPreview(e.target.value)}
          />
        </Field>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn btn-ghost min-h-10 px-3 text-xs"
            onClick={findCover}
            disabled={findingCover}
          >
            {findingCover ? "Finding…" : "Find cover"}
          </button>
          {coverStatus ? <p className="text-xs text-ink-dim">{coverStatus}</p> : null}
        </div>
        {coverPreview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverPreview}
            alt="Cover preview"
            className="mt-3 h-32 w-auto object-contain"
          />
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
