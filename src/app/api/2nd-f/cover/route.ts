import { findBookCover } from "@/lib/reading-group/covers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const title = url.searchParams.get("title") ?? "";
  const author = url.searchParams.get("author") ?? "";

  if (!title.trim()) {
    return Response.json({ url: null, error: "Book title is required." }, { status: 400 });
  }

  const cover = await findBookCover(title, author);
  if (!cover) {
    return Response.json({ url: null, error: "No cover found on Open Library." });
  }

  return Response.json({ url: cover });
}
