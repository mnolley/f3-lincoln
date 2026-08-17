import { findBookCover } from "@/lib/reading-group/covers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const title = url.searchParams.get("title") ?? "";
  const author = url.searchParams.get("author") ?? "";

  if (!title.trim()) {
    return Response.json({ url: null, error: "Enter a book title first." }, { status: 400 });
  }

  const result = await findBookCover(title, author);
  return Response.json(result);
}
