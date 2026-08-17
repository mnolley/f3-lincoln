import Link from "next/link";
import { logoutAdmin } from "@/app/2nd-f/admin/actions";

export function AdminNav({ current }: { current: "home" | "calendar" | "poll" }) {
  const items = [
    { href: "/2nd-f/admin", label: "Overview", key: "home" as const },
    { href: "/2nd-f/admin/calendar", label: "Manage Calendar", key: "calendar" as const },
    { href: "/2nd-f/admin/poll", label: "Create / Edit Poll", key: "poll" as const },
  ];

  return (
    <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <nav className="flex flex-wrap gap-2" aria-label="Admin">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`btn min-h-11 px-4 text-xs ${
              current === item.key ? "btn-primary" : "btn-ghost"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <form action={logoutAdmin}>
        <button type="submit" className="btn btn-ghost min-h-11 px-4 text-xs">
          Logout
        </button>
      </form>
    </div>
  );
}
