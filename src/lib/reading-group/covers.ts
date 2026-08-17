type OpenLibraryDoc = {
  cover_i?: number;
  isbn?: string[];
};

type OpenLibrarySearch = {
  numFound?: number;
  docs?: OpenLibraryDoc[];
};

type GoogleBooksResponse = {
  items?: Array<{
    volumeInfo?: {
      imageLinks?: {
        thumbnail?: string;
        smallThumbnail?: string;
        small?: string;
        medium?: string;
      };
    };
  }>;
};

async function fetchJson<T>(url: string): Promise<{ data: T | null; error?: string }> {
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return { data: null, error: `Lookup failed (${res.status})` };
    return { data: (await res.json()) as T };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Network error";
    return { data: null, error: msg };
  }
}

function coverFromOpenLibraryDoc(doc: OpenLibraryDoc): string | null {
  if (typeof doc.cover_i === "number" && doc.cover_i > 0) {
    return `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`;
  }
  const isbn = doc.isbn?.find((value) => {
    const digits = value.replace(/-/g, "");
    return /^\d{10}(\d{3})?$/.test(digits);
  });
  if (isbn) {
    return `https://covers.openlibrary.org/b/isbn/${isbn.replace(/-/g, "")}-L.jpg`;
  }
  return null;
}

async function searchOpenLibrary(query: string): Promise<{ url: string | null; error?: string }> {
  const params = new URLSearchParams({ q: query, limit: "12" });
  const { data, error } = await fetchJson<OpenLibrarySearch>(
    `https://openlibrary.org/search.json?${params}`
  );
  if (!data) return { url: null, error };
  for (const doc of data.docs ?? []) {
    const url = coverFromOpenLibraryDoc(doc);
    if (url) return { url };
  }
  return { url: null };
}

function upgradeGoogleCover(url: string): string {
  return url
    .replace(/^http:\/\//, "https://")
    .replace("&edge=curl", "")
    .replace("zoom=1", "zoom=2");
}

async function searchGoogleBooks(
  title: string,
  author: string
): Promise<{ url: string | null; error?: string }> {
  const q = [title, author].filter(Boolean).join(" ");
  const params = new URLSearchParams({
    q,
    maxResults: "8",
    printType: "books",
  });
  const { data, error } = await fetchJson<GoogleBooksResponse>(
    `https://www.googleapis.com/books/v1/volumes?${params}`
  );
  if (!data) return { url: null, error };
  for (const item of data.items ?? []) {
    const links = item.volumeInfo?.imageLinks;
    const raw = links?.medium || links?.small || links?.thumbnail || links?.smallThumbnail;
    if (raw) return { url: upgradeGoogleCover(raw) };
  }
  return { url: null };
}

/** Open Library first, then Google Books. Safe to call from the browser or the server. */
export async function findBookCover(
  title: string,
  author = ""
): Promise<{ url: string | null; error?: string }> {
  const bookTitle = title.trim();
  if (!bookTitle) return { url: null, error: "Enter a book title first." };

  const authorName = author.trim();
  const combined = [bookTitle, authorName].filter(Boolean).join(" ");

  const ol = await searchOpenLibrary(combined);
  if (ol.url) return ol;

  const google = await searchGoogleBooks(bookTitle, authorName);
  if (google.url) return google;

  return {
    url: null,
    error: ol.error || google.error || "No cover found for that title.",
  };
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
