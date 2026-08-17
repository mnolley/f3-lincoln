"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { nav, paxMenu, secondFMenu, site, type PaxLink } from "@/lib/site";

function PaxItem({
  link,
  onNavigate,
}: {
  link: PaxLink;
  onNavigate?: () => void;
}) {
  const className =
    "block rounded-md px-3 py-2.5 hover:bg-gloom-deep focus:bg-gloom-deep focus:outline-none";

  if (link.external) {
    return (
      <a
        href={link.href}
        className={className}
        target="_blank"
        rel="noreferrer"
        onClick={onNavigate}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-xs font-bold uppercase tracking-wide text-white">
            {link.label}
          </span>
          <span className="text-[10px] text-ink-dim" aria-hidden>
            ↗
          </span>
        </div>
        {link.description ? (
          <p className="mt-0.5 text-xs text-ink-dim">{link.description}</p>
        ) : null}
      </a>
    );
  }

  return (
    <Link href={link.href} className={className} onClick={onNavigate}>
      <span className="font-display text-xs font-bold uppercase tracking-wide text-white">
        {link.label}
      </span>
      {link.description ? (
        <p className="mt-0.5 text-xs text-ink-dim">{link.description}</p>
      ) : null}
    </Link>
  );
}

function DesktopDropdown({
  label,
  eyebrow,
  blurb,
  children,
}: {
  label: string;
  eyebrow: string;
  blurb: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className={`rounded px-3 py-2 font-display text-xs font-bold uppercase tracking-[0.12em] transition-colors ${
          open ? "bg-gloom text-white" : "text-ink-muted hover:bg-gloom hover:text-white"
        }`}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
      >
        {label} ▾
      </button>
      {open ? (
        <div
          className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-gloom-border bg-gloom shadow-2xl shadow-black/50"
          role="menu"
        >
          <div className="border-b border-gloom-border bg-gloom-panel px-4 py-3">
            <p className="font-display text-xs font-bold uppercase tracking-[0.14em] text-f3-red">
              {eyebrow}
            </p>
            <p className="mt-1 text-xs text-ink-dim">{blurb}</p>
          </div>
          <div onClick={() => setOpen(false)}>{children}</div>
        </div>
      ) : null}
    </div>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const [mobileSecondFOpen, setMobileSecondFOpen] = useState(false);
  const [mobilePaxOpen, setMobilePaxOpen] = useState(false);
  const menuId = useId();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const closeAll = () => {
    setOpen(false);
    setMobilePaxOpen(false);
    setMobileSecondFOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-gloom-border bg-gloom-deep/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 page-x py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex min-w-0 flex-1 items-center gap-6">
        <Link href="/" className="flex min-w-0 shrink-0 items-center gap-3" onClick={closeAll}>
          <Image
            src="/brand/F3Lincoln_Logo.png"
            alt="F3 Lincoln"
            width={56}
            height={56}
            className="h-12 w-12 object-contain sm:h-14 sm:w-14"
            priority
          />
          <div className="min-w-0">
            <div className="font-display text-sm font-bold uppercase tracking-[0.12em] text-white sm:text-base">
              {site.name}
            </div>
            <div className="hidden text-xs text-ink-dim sm:block">{site.tagline}</div>
          </div>
        </Link>

        <nav className="hidden min-w-0 flex-1 items-center justify-start gap-0.5 lg:flex" aria-label="Primary">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded px-3 py-2 font-display text-xs font-bold uppercase tracking-[0.12em] text-ink-muted hover:bg-gloom hover:text-white"
            >
              {item.label}
            </Link>
          ))}

          <DesktopDropdown
            label="2nd F"
            eyebrow="Fellowship"
            blurb="Off the asphalt — books, beers, and brotherhood"
          >
            <div className="p-2">
              {secondFMenu.map((link) => (
                <PaxItem key={link.href + link.label} link={link} />
              ))}
            </div>
          </DesktopDropdown>

          <DesktopDropdown
            label="Pax"
            eyebrow="Pax Menu"
            blurb="Tools for HIMs — Lincoln + Nation resources"
          >
            <div className="max-h-[min(70vh,32rem)] overflow-y-auto p-2">
              {paxMenu.map((group) => (
                <div key={group.title} className="mb-2 last:mb-0">
                  <p className="px-3 py-1.5 font-display text-[10px] font-bold uppercase tracking-[0.16em] text-ink-dim">
                    {group.title}
                  </p>
                  <div className="space-y-0.5">
                    {group.links.map((link) => (
                      <PaxItem key={link.href + link.label} link={link} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {site.slackUrl ? (
              <div className="border-t border-gloom-border p-3">
                <a
                  href={site.slackUrl}
                  className="btn btn-primary w-full"
                  target="_blank"
                  rel="noreferrer"
                >
                  {site.slackLabel}
                </a>
              </div>
            ) : null}
          </DesktopDropdown>

          <Link href="/new" className="btn btn-primary ml-2">
            Start Here
          </Link>
        </nav>
        </div>

        <button
          type="button"
          className="relative z-10 inline-flex min-h-11 items-center justify-center rounded border-2 border-gloom-border px-3 font-display text-sm font-bold uppercase tracking-[0.06em] text-ink hover:border-f3-red hover:text-white lg:hidden"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>

      {open ? (
        <nav
          id={menuId}
          className="border-t border-gloom-border bg-gloom page-x py-3 lg:hidden safe-bottom"
          aria-label="Mobile"
        >
          <ul className="flex flex-col gap-1">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="block rounded px-3 py-3 font-display text-sm font-bold uppercase tracking-[0.12em] text-ink hover:bg-gloom-deep"
                  onClick={closeAll}
                >
                  {item.label}
                </Link>
              </li>
            ))}

            <li>
              <button
                type="button"
                className="flex w-full items-center justify-between rounded px-3 py-3 font-display text-sm font-bold uppercase tracking-[0.12em] text-ink hover:bg-gloom-deep"
                aria-expanded={mobileSecondFOpen}
                onClick={() => setMobileSecondFOpen((v) => !v)}
              >
                <span>2nd F</span>
                <span className="text-ink-dim">{mobileSecondFOpen ? "−" : "+"}</span>
              </button>
              {mobileSecondFOpen ? (
                <div className="mb-2 ml-2 space-y-0.5 border-l-2 border-f3-red/40 pl-3">
                  {secondFMenu.map((link) => (
                    <PaxItem
                      key={link.href + link.label}
                      link={link}
                      onNavigate={closeAll}
                    />
                  ))}
                </div>
              ) : null}
            </li>

            <li>
              <button
                type="button"
                className="flex w-full items-center justify-between rounded px-3 py-3 font-display text-sm font-bold uppercase tracking-[0.12em] text-ink hover:bg-gloom-deep"
                aria-expanded={mobilePaxOpen}
                onClick={() => setMobilePaxOpen((v) => !v)}
              >
                <span>Pax</span>
                <span className="text-ink-dim">{mobilePaxOpen ? "−" : "+"}</span>
              </button>
              {mobilePaxOpen ? (
                <div className="mb-2 ml-2 space-y-3 border-l-2 border-f3-red/40 pl-3">
                  {paxMenu.map((group) => (
                    <div key={group.title}>
                      <p className="px-2 py-1 font-display text-[10px] font-bold uppercase tracking-[0.16em] text-f3-red">
                        {group.title}
                      </p>
                      <div className="space-y-0.5">
                        {group.links.map((link) => (
                          <PaxItem
                            key={link.href + link.label}
                            link={link}
                            onNavigate={closeAll}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </li>

            <li className="pt-2">
              <Link href="/new" className="btn btn-primary w-full" onClick={closeAll}>
                Start Here
              </Link>
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
