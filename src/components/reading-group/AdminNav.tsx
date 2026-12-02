import Link from "next/link";

export function AdminNav({ current }: { current: "schedule" | "poll" | "challenges" }) {
  const items = [
    { href: "/2nd-f/admin", label: "Schedule", key: "schedule" as const },
    { href: "/2nd-f/admin/poll", label: "Polls", key: "poll" as const },
    { href: "/2nd-f/admin/challenges", label: "Challenges", key: "challenges" as const },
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
      <form action="/api/2nd-f/auth" method="post">
        <input type="hidden" name="intent" value="logout" />
        <button type="submit" className="btn btn-ghost min-h-11 px-4 text-xs">
          Logout
        </button>
      </form>
    </div>
  );
}
