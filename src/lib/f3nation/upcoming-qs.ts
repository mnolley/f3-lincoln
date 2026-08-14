export type NationQClaim = {
  ymd: string;
  ao: string;
  qic: string;
  title?: string;
};

const API = "https://api.f3nation.com";
const LINCOLN_REGION_ID = 51173;
const PUBLIC_MAP_KEY = "f3_map_service_account";

function apiKey(): string {
  return process.env.F3_NATION_API_KEY?.trim() || PUBLIC_MAP_KEY;
}

/**
 * Planned Qs from F3 Nation / Paxminer calendar (assignments, not just preblasts).
 */
export async function fetchNationUpcomingQs(): Promise<{
  claims: NationQClaim[];
  error?: string;
}> {
  const url = new URL(`${API}/v1/event-instance/calendar-home-schedule`);
  url.searchParams.set("userId", "1");
  url.searchParams.set("regionOrgId", String(LINCOLN_REGION_ID));
  url.searchParams.set("startDate", new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date()));
  url.searchParams.set("limit", "30");

  try {
    const res = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${apiKey()}`,
        Client: "f3lincoln.com",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      return { claims: [], error: `F3 Nation calendar HTTP ${res.status}` };
    }
    const data = (await res.json()) as {
      events?: Array<{
        startDate?: string;
        orgName?: string;
        plannedQs?: string | null;
        name?: string;
        startTime?: string;
      }>;
    };

    const claims: NationQClaim[] = [];
    for (const event of data.events ?? []) {
      const ymd = event.startDate?.trim();
      const qic = event.plannedQs?.trim();
      const ao = event.orgName?.trim() || "Sparta";
      if (!ymd || !qic) continue;
      if (!/sparta/i.test(ao)) continue;
      claims.push({
        ymd,
        ao: "Sparta",
        qic,
        title: event.name && event.name !== "Sparta" ? event.name : undefined,
      });
    }
    return { claims };
  } catch (e) {
    return {
      claims: [],
      error: e instanceof Error ? e.message : "F3 Nation calendar failed",
    };
  }
}
