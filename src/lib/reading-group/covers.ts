type OpenLibraryDoc = {
  title?: string;
  cover_i?: number;
  isbn?: string[];
};

type OpenLibrarySearch = {
  docs?: OpenLibraryDoc[];
};

type GoogleBooksResponse = {
  items?: Array<{
    volumeInfo?: {
      imageLinks?: {
        thumbnail?: string;
        smallThumbnail?: string;
      };
    };
  }>;
};

const USER_AGENT = "F3LincolnReadingGroup/1.0 (https://f3lincoln.com)";

function coverFromOpenLibraryDoc(doc: OpenLibraryDoc): string | null {
  if (typeof doc.cover_i === "number" && doc.cover_i > 0) {
    return `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`;
  }
  const isbn = doc.isbn?.find((value) => /^\d{10}(\d{3})?$/.test(value.replace(/-/g, "")));
  if (isbn) {
    return `https://covers.openlibrary.org/b/isbn/${isbn.replace(/-/g, "")}-L.jpg`;
  }
  return null;
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function searchOpenLibrary(query: string): Promise<string | null> {
  const params = new URLSearchParams({ q: query, limit: "10" });
  const data = await fetchJson<OpenLibrarySearch>(
    `https://openlibrary.org/search.json?${params}`
  );
  for (const doc of data?.docs ?? []) {
    const url = coverFromOpenLibraryDoc(doc);
    if (url) return url;
  }
  return null;
}

function upgradeGoogleCover(url: string): string {
  return url
    .replace(/^http:\/\//, "https://")
    .replace("&edge=curl", "")
    .replace("zoom=1", "zoom=2")
    .replace("zoom=5", "zoom=2");
}

async function searchGoogleBooks(title: string, author: string): Promise<string | null> {
  const parts = [`intitle:${title}`];
  if (author) parts.push(`inauthor:${author}`);
  const params = new URLSearchParams({
    q: parts.join(" "),
    maxResults: "5",
    printType: "books",
    fields: "items/volumeInfo/imageLinks",
  });
  const data = await fetchJson<GoogleBooksResponse>(
    `https://www.googleapis.com/books/v1/volumes?${params}`
  );
  for (const item of data?.items ?? []) {
    const links = item.volumeInfo?.imageLinks;
    const raw = links?.thumbnail || links?.smallThumbnail;
    if (raw) return upgradeGoogleCover(raw);
  }
  return null;
}

/** Look up a cover. Open Library first, Google Books if OL has no image. */
export async function findBookCover(
  title: string,
  author = ""
): Promise<{ url: string | null; error?: string }> {
  const bookTitle = title.trim();
  if (!bookTitle) return { url: null, error: "Enter a book title first." };

  const authorName = author.trim();
  const combined = [bookTitle, authorName].filter(Boolean).join(" ");

  const fromOl =
    (await searchOpenLibrary(combined)) ||
    (authorName ? await searchOpenLibrary(bookTitle) : null);
  if (fromOl) return { url: fromOl };

  const fromGoogle = await searchGoogleBooks(bookTitle, authorName);
  if (fromGoogle) return { url: fromGoogle };

  return { url: null, error: "No cover found for that title." };
}

export async function resolveCoverImage(
  title: string,
  author: string,
  existing?: string
): Promise<string> {
  const stored = existing?.trim() ?? "";
  if (stored) return stored;
  if (!title.trim()) return "";
  const result = await findBookCover(title, author);
  return result.url ?? "";
}
