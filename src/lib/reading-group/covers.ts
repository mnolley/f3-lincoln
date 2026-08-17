type OpenLibraryDoc = {
  title?: string;
  cover_i?: number;
  isbn?: string[];
  author_name?: string[];
};

type OpenLibrarySearch = {
  docs?: OpenLibraryDoc[];
};

const USER_AGENT = "F3LincolnReadingGroup/1.0 (https://f3lincoln.com; reading-group covers)";

function coverUrlFromDoc(doc: OpenLibraryDoc): string | null {
  if (doc.cover_i) {
    return `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`;
  }
  const isbn = doc.isbn?.find((value) => value.trim());
  if (isbn) {
    return `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(isbn)}-L.jpg`;
  }
  return null;
}

/** Look up a cover on Open Library (Internet Archive). Returns a cover image URL or null. */
export async function findBookCover(
  title: string,
  author = ""
): Promise<string | null> {
  const bookTitle = title.trim();
  if (!bookTitle) return null;

  const params = new URLSearchParams({
    title: bookTitle,
    limit: "8",
    fields: "title,cover_i,isbn,author_name",
  });
  if (author.trim()) params.set("author", author.trim());

  try {
    const res = await fetch(`https://openlibrary.org/search.json?${params}`, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      next: { revalidate: 60 * 60 * 24 * 7 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as OpenLibrarySearch;
    const docs = data.docs ?? [];
    const withCover = docs.find((doc) => Boolean(coverUrlFromDoc(doc)));
    return withCover ? coverUrlFromDoc(withCover) : null;
  } catch {
    return null;
  }
}

export async function resolveCoverImage(
  title: string,
  author: string,
  existing?: string
): Promise<string> {
  const stored = existing?.trim() ?? "";
  if (stored) return stored;
  return (await findBookCover(title, author)) ?? "";
}
