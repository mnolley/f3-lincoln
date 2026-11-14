import { getCover } from "@/lib/storage/covers";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return new Response("Not found", { status: 404 });
  }

  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  const contentType = TYPES[ext] || "application/octet-stream";

  const result = await getCover(filename);
  if (!result.body) {
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "public, max-age=60" },
    });
  }
  return new Response(result.body, {
    headers: {
      "Content-Type":
        result.contentType && result.contentType !== "application/octet-stream"
          ? result.contentType
          : contentType,
      // Filenames are unique per upload, so the CDN can cache them for a long time.
      "Cache-Control": "public, max-age=86400, s-maxage=2592000, immutable",
    },
  });
}
