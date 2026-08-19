export function BookQ({
  name,
  photoUrl,
  size = "md",
}: {
  name: string;
  photoUrl?: string;
  size?: "sm" | "md";
}) {
  const dim = size === "sm" ? "h-8 w-8" : "h-10 w-10";
  return (
    <span className="inline-flex items-center gap-2">
      {photoUrl ? (
        // Slack CDN avatars
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoUrl}
          alt=""
          className={`${dim} shrink-0 rounded-full object-cover`}
        />
      ) : null}
      <span>{name}</span>
    </span>
  );
}
