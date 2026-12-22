import "server-only";
import { getCachedSystemSetting, setSystemSetting } from "@/lib/db/settings";
import {
  decryptGscSecret,
  encryptGscSecret,
  parseServiceAccountJson,
  resolveGoogleAccessToken,
  type GoogleCredentialPayload,
} from "./google-oauth";

const GSC_SETTING_KEY = "gsc_integration_config_v1";

interface StoredGscConfig {
  siteUrl: string;
  authMode: "service_account" | "oauth_refresh" | "access_token";
  serviceAccountEmail?: string | null;
  encryptedCredentials: string;
  updatedAt: string;
}

export interface GscStatusInfo {
  connected: boolean;
  source: "db" | "env" | "none";
  siteUrl: string;
  authMode?: "service_account" | "oauth_refresh" | "access_token";
  serviceAccountEmail?: string | null;
  updatedAt?: string | null;
}

export interface GscQueryRow {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscPageRow {
  page: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscDailyRow {
  date: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscSitemapInfo {
  path: string;
  lastSubmitted?: string;
  lastDownloaded?: string;
  isPending?: boolean;
  warnings: number;
  errors: number;
  submittedUrls: number;
  indexedUrls: number;
}

export interface GscDashboardData {
  connected: boolean;
  siteUrl: string | null;
  periodDays: number;
  startDate: string;
  endDate: string;
  summary: {
    totalClicks: number;
    totalImpressions: number;
    avgCtr: number;
    avgPosition: number;
    prevClicks: number | null;
    prevImpressions: number | null;
    clicksDeltaPct: number | null;
    impressionsDeltaPct: number | null;
  };
  dailyTrend: GscDailyRow[];
  topQueries: GscQueryRow[];
  topPages: GscPageRow[];
  quickWins: GscQueryRow[];
  lowCtrOpportunities: GscQueryRow[];
  sitemaps: GscSitemapInfo[];
  error?: string;
}

export function normalizeGscSiteUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "sc-domain:vam3dhentai.online";
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("sc-domain:")
  ) {
    return trimmed;
  }
  return `sc-domain:${trimmed.replace(/^\/+|\/+$/g, "")}`;
}

function formatIsoDateDaysAgo(daysAgo: number): string {
  const d = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

async function loadRawGscCredentials(): Promise<{
  siteUrl: string;
  creds: GoogleCredentialPayload;
  source: "db" | "env";
  authMode: "service_account" | "oauth_refresh" | "access_token";
  serviceAccountEmail?: string | null;
  updatedAt?: string | null;
} | null> {
  // 1. Check DB system_settings first
  try {
    const raw = await getCachedSystemSetting(GSC_SETTING_KEY, "");
    if (raw) {
      const stored = JSON.parse(raw) as StoredGscConfig;
      if (stored?.encryptedCredentials && stored?.siteUrl) {
        const decrypted = decryptGscSecret(stored.encryptedCredentials);
        if (decrypted) {
          const creds = JSON.parse(decrypted) as GoogleCredentialPayload;
          return {
            siteUrl: normalizeGscSiteUrl(stored.siteUrl),
            creds,
            source: "db",
            authMode: stored.authMode,
            serviceAccountEmail: stored.serviceAccountEmail ?? null,
            updatedAt: stored.updatedAt ?? null,
          };
        }
      }
    }
  } catch (err) {
    console.warn("Error reading DB GSC config:", err);
  }

  // 2. Fallback to environment variables (.env.local)
  const envSa = process.env.GSC_SERVICE_ACCOUNT_JSON?.trim();
  const envRefresh = process.env.GSC_REFRESH_TOKEN?.trim();
  const envSiteUrl = normalizeGscSiteUrl(
    process.env.GSC_SITE_URL || "sc-domain:vam3dhentai.online",
  );

  if (envSa) {
    const parsedSa = parseServiceAccountJson(envSa);
    return {
      siteUrl: envSiteUrl,
      creds: { accessToken: envSa },
      source: "env",
      authMode: "service_account",
      serviceAccountEmail: parsedSa?.clientEmail ?? null,
      updatedAt: null,
    };
  }

  if (envRefresh && process.env.GSC_CLIENT_ID && process.env.GSC_CLIENT_SECRET) {
    return {
      siteUrl: envSiteUrl,
      creds: {
        refreshToken: envRefresh,
        clientId: process.env.GSC_CLIENT_ID,
        clientSecret: process.env.GSC_CLIENT_SECRET,
      },
      source: "env",
      authMode: "oauth_refresh",
      serviceAccountEmail: null,
      updatedAt: null,
    };
  }

  return null;
}

export async function getGscConfigStatus(): Promise<GscStatusInfo> {
  const loaded = await loadRawGscCredentials();
  if (!loaded) {
    return {
      connected: false,
      source: "none",
      siteUrl: "sc-domain:vam3dhentai.online",
    };
  }
  return {
    connected: true,
    source: loaded.source,
    siteUrl: loaded.siteUrl,
    authMode: loaded.authMode,
    serviceAccountEmail: loaded.serviceAccountEmail ?? null,
    updatedAt: loaded.updatedAt ?? null,
  };
}

export async function saveAndVerifyGscConfig(input: {
  siteUrl: string;
  serviceAccountJson?: string;
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
}): Promise<{ success: boolean; status?: GscStatusInfo; error?: string }> {
  const siteUrl = normalizeGscSiteUrl(input.siteUrl);

  let creds: GoogleCredentialPayload = {};
  let authMode: "service_account" | "oauth_refresh" | "access_token" = "service_account";
  let serviceAccountEmail: string | null = null;

  if (input.serviceAccountJson?.trim()) {
    const sa = parseServiceAccountJson(input.serviceAccountJson);
    if (!sa) {
      return {
        success: false,
        error:
          "File JSON không hợp lệ. Hãy dán nguyên nội dung file Service Account JSON tải từ Google Cloud (có type: service_account, client_email, private_key).",
      };
    }
    creds = { accessToken: input.serviceAccountJson.trim() };
    authMode = "service_account";
    serviceAccountEmail = sa.clientEmail;
  } else if (
    input.refreshToken?.trim() &&
    input.clientId?.trim() &&
    input.clientSecret?.trim()
  ) {
    creds = {
      refreshToken: input.refreshToken.trim(),
      clientId: input.clientId.trim(),
      clientSecret: input.clientSecret.trim(),
    };
    authMode = "oauth_refresh";
  } else {
    return {
      success: false,
      error: "Vui lòng dán Service Account JSON hoặc nhập đủ Client ID + Client Secret + Refresh Token.",
    };
  }

  // 1. Exchange live token
  const tokenRes = await resolveGoogleAccessToken(creds);
  if (!tokenRes.token) {
    return {
      success: false,
      error: tokenRes.error || "Không thể lấy Access Token từ Google OAuth.",
    };
  }

  // 2. Verify property access on GSC
  const testEndpoint = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
  const testRes = await fetch(testEndpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${tokenRes.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      startDate: formatIsoDateDaysAgo(7),
      endDate: formatIsoDateDaysAgo(1),
      rowLimit: 1,
    }),
    signal: AbortSignal.timeout(12_000),
  });

  if (!testRes.ok) {
    const errText = await testRes.text().catch(() => "");
    if (testRes.status === 403) {
      return {
        success: false,
        error: serviceAccountEmail
          ? `Google trả về 403 (Chưa cấp quyền). Hãy vào Google Search Console → Cài đặt → Người dùng và quyền → Thêm người dùng: "${serviceAccountEmail}" (quyền Đầy đủ hoặc Bị hạn chế) cho thuộc tính "${siteUrl}".`
          : `Google trả về 403 (Chưa cấp quyền) cho thuộc tính "${siteUrl}".`,
      };
    }
    return {
      success: false,
      error: `Không kết nối được GSC (${testRes.status}): ${errText.slice(0, 220)}`,
    };
  }

  // 3. Encrypt & store in system_settings
  const stored: StoredGscConfig = {
    siteUrl,
    authMode,
    serviceAccountEmail,
    encryptedCredentials: encryptGscSecret(JSON.stringify(creds)),
    updatedAt: new Date().toISOString(),
  };

  await setSystemSetting(GSC_SETTING_KEY, JSON.stringify(stored));

  return {
    success: true,
    status: {
      connected: true,
      source: "db",
      siteUrl,
      authMode,
      serviceAccountEmail,
      updatedAt: stored.updatedAt,
    },
  };
}

export async function disconnectGscConfig(): Promise<void> {
  await setSystemSetting(GSC_SETTING_KEY, "");
}

export async function fetchGscDashboardData(
  requestedDays = 28,
): Promise<GscDashboardData> {
  const days = Math.min(90, Math.max(7, Number(requestedDays) || 28));
  const startDate = formatIsoDateDaysAgo(days);
  const endDate = formatIsoDateDaysAgo(1);
  const prevStartDate = formatIsoDateDaysAgo(days * 2);
  const prevEndDate = formatIsoDateDaysAgo(days + 1);

  const emptyResult: GscDashboardData = {
    connected: false,
    siteUrl: null,
    periodDays: days,
    startDate,
    endDate,
    summary: {
      totalClicks: 0,
      totalImpressions: 0,
      avgCtr: 0,
      avgPosition: 0,
      prevClicks: null,
      prevImpressions: null,
      clicksDeltaPct: null,
      impressionsDeltaPct: null,
    },
    dailyTrend: [],
    topQueries: [],
    topPages: [],
    quickWins: [],
    lowCtrOpportunities: [],
    sitemaps: [],
  };

  const loaded = await loadRawGscCredentials();
  if (!loaded) {
    return emptyResult;
  }

  const tokenRes = await resolveGoogleAccessToken(loaded.creds);
  if (!tokenRes.token) {
    return {
      ...emptyResult,
      connected: true,
      siteUrl: loaded.siteUrl,
      error: tokenRes.error || "Không lấy được Access Token từ Google.",
    };
  }

  const encodedSite = encodeURIComponent(loaded.siteUrl);
  const analyticsUrl = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodedSite}/searchAnalytics/query`;
  const sitemapsUrl = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodedSite}/sitemaps`;
  const headers = {
    Authorization: `Bearer ${tokenRes.token}`,
    "Content-Type": "application/json",
  };

  try {
    const [queriesRes, pagesRes, dailyRes, curTotalsRes, prevTotalsRes, sitemapsRes] =
      await Promise.all([
        fetch(analyticsUrl, {
          method: "POST",
          headers,
          body: JSON.stringify({
            startDate,
            endDate,
            dimensions: ["query"],
            rowLimit: 100,
          }),
          signal: AbortSignal.timeout(15_000),
        }),
        fetch(analyticsUrl, {
          method: "POST",
          headers,
          body: JSON.stringify({
            startDate,
            endDate,
            dimensions: ["page"],
            rowLimit: 50,
          }),
          signal: AbortSignal.timeout(15_000),
        }).catch(() => null),
        fetch(analyticsUrl, {
          method: "POST",
          headers,
          body: JSON.stringify({
            startDate,
            endDate,
            dimensions: ["date"],
            rowLimit: 90,
          }),
          signal: AbortSignal.timeout(15_000),
        }).catch(() => null),
        fetch(analyticsUrl, {
          method: "POST",
          headers,
          body: JSON.stringify({
            startDate,
            endDate,
            rowLimit: 1,
          }),
          signal: AbortSignal.timeout(15_000),
        }).catch(() => null),
        fetch(analyticsUrl, {
          method: "POST",
          headers,
          body: JSON.stringify({
            startDate: prevStartDate,
            endDate: prevEndDate,
            rowLimit: 1,
          }),
          signal: AbortSignal.timeout(15_000),
        }).catch(() => null),
        fetch(sitemapsUrl, {
          method: "GET",
          headers,
          signal: AbortSignal.timeout(12_000),
        }).catch(() => null),
      ]);

    if (!queriesRes.ok) {
      const errText = await queriesRes.text().catch(() => "");
      return {
        ...emptyResult,
        connected: true,
        siteUrl: loaded.siteUrl,
        error: `Lỗi gọi GSC API (${queriesRes.status}): ${errText.slice(0, 220)}`,
      };
    }

    type RawRow = {
      keys?: string[];
      clicks?: number;
      impressions?: number;
      ctr?: number;
      position?: number;
    };

    const queriesJson = (await queriesRes.json()) as { rows?: RawRow[] };
    const pagesJson = pagesRes?.ok
      ? ((await pagesRes.json().catch(() => null)) as { rows?: RawRow[] } | null)
      : null;
    const dailyJson = dailyRes?.ok
      ? ((await dailyRes.json().catch(() => null)) as { rows?: RawRow[] } | null)
      : null;
    const curTotalsJson = curTotalsRes?.ok
      ? ((await curTotalsRes.json().catch(() => null)) as { rows?: RawRow[] } | null)
      : null;
    const prevTotalsJson = prevTotalsRes?.ok
      ? ((await prevTotalsRes.json().catch(() => null)) as { rows?: RawRow[] } | null)
      : null;
    const sitemapsJson = sitemapsRes?.ok
      ? ((await sitemapsRes.json().catch(() => null)) as {
          sitemap?: Array<{
            path?: string;
            lastSubmitted?: string;
            lastDownloaded?: string;
            isPending?: boolean;
            warnings?: string | number;
            errors?: string | number;
            contents?: Array<{ submitted?: string | number; indexed?: string | number }>;
          }>;
        } | null)
      : null;

    const topQueries: GscQueryRow[] = (queriesJson.rows ?? [])
      .map((r) => ({
        query: r.keys?.[0] ?? "",
        clicks: Math.round(r.clicks ?? 0),
        impressions: Math.round(r.impressions ?? 0),
        ctr: Number(((r.ctr ?? 0) * 100).toFixed(2)),
        position: Number((r.position ?? 0).toFixed(1)),
      }))
      .filter((r) => r.query.length > 0);

    const topPages: GscPageRow[] = (pagesJson?.rows ?? [])
      .map((r) => ({
        page: r.keys?.[0] ?? "",
        clicks: Math.round(r.clicks ?? 0),
        impressions: Math.round(r.impressions ?? 0),
        ctr: Number(((r.ctr ?? 0) * 100).toFixed(2)),
        position: Number((r.position ?? 0).toFixed(1)),
      }))
      .filter((r) => r.page.length > 0);

    const dailyTrend: GscDailyRow[] = (dailyJson?.rows ?? [])
      .map((r) => ({
        date: r.keys?.[0] ?? "",
        clicks: Math.round(r.clicks ?? 0),
        impressions: Math.round(r.impressions ?? 0),
        ctr: Number(((r.ctr ?? 0) * 100).toFixed(2)),
        position: Number((r.position ?? 0).toFixed(1)),
      }))
      .filter((r) => r.date.length > 0)
      .sort((a, b) => a.date.localeCompare(b.date));

    const curRow = curTotalsJson?.rows?.[0];
    const prevRow = prevTotalsJson?.rows?.[0];

    const totalClicks =
      typeof curRow?.clicks === "number"
        ? Math.round(curRow.clicks)
        : topQueries.reduce((s, q) => s + q.clicks, 0);
    const totalImpressions =
      typeof curRow?.impressions === "number"
        ? Math.round(curRow.impressions)
        : topQueries.reduce((s, q) => s + q.impressions, 0);
    const avgCtr =
      typeof curRow?.ctr === "number"
        ? Number((curRow.ctr * 100).toFixed(2))
        : totalImpressions > 0
          ? Number(((totalClicks / totalImpressions) * 100).toFixed(2))
          : 0;
    const avgPosition =
      typeof curRow?.position === "number"
        ? Number(curRow.position.toFixed(1))
        : topQueries.length > 0
          ? Number(
              (
                topQueries.reduce((s, q) => s + q.position, 0) / topQueries.length
              ).toFixed(1),
            )
          : 0;

    const prevClicks =
      typeof prevRow?.clicks === "number" ? Math.round(prevRow.clicks) : null;
    const prevImpressions =
      typeof prevRow?.impressions === "number"
        ? Math.round(prevRow.impressions)
        : null;

    const clicksDeltaPct =
      prevClicks !== null && prevClicks > 0
        ? Number((((totalClicks - prevClicks) / prevClicks) * 100).toFixed(1))
        : null;
    const impressionsDeltaPct =
      prevImpressions !== null && prevImpressions > 0
        ? Number(
            (
              ((totalImpressions - prevImpressions) / prevImpressions) *
              100
            ).toFixed(1),
          )
        : null;

    // Quick Wins: positions 4–25 with impressions (easiest to push to Top 1–3)
    const quickWins = topQueries
      .filter((q) => q.position >= 4 && q.position <= 25 && q.impressions >= 5)
      .sort((a, b) => b.impressions - a.impressions)
      .slice(0, 20);

    // Low CTR opportunities: visible on page 1-2 (pos <= 15) with impressions >= 15 and CTR < 10%
    const lowCtrOpportunities = topQueries
      .filter((q) => q.position <= 15 && q.impressions >= 15 && q.ctr < 10)
      .sort((a, b) => b.impressions - a.impressions)
      .slice(0, 15);

    const sitemaps: GscSitemapInfo[] = (sitemapsJson?.sitemap ?? []).map((sm) => {
      const submittedUrls = (sm.contents ?? []).reduce(
        (acc, c) => acc + (Number(c.submitted) || 0),
        0,
      );
      const indexedUrls = (sm.contents ?? []).reduce(
        (acc, c) => acc + (Number(c.indexed) || 0),
        0,
      );
      return {
        path: sm.path || "",
        lastSubmitted: sm.lastSubmitted,
        lastDownloaded: sm.lastDownloaded,
        isPending: sm.isPending,
        warnings: Number(sm.warnings) || 0,
        errors: Number(sm.errors) || 0,
        submittedUrls,
        indexedUrls,
      };
    });

    return {
      connected: true,
      siteUrl: loaded.siteUrl,
      periodDays: days,
      startDate,
      endDate,
      summary: {
        totalClicks,
        totalImpressions,
        avgCtr,
        avgPosition,
        prevClicks,
        prevImpressions,
        clicksDeltaPct,
        impressionsDeltaPct,
      },
      dailyTrend,
      topQueries,
      topPages,
      quickWins,
      lowCtrOpportunities,
      sitemaps,
    };
  } catch (err: any) {
    return {
      ...emptyResult,
      connected: true,
      siteUrl: loaded.siteUrl,
      error: err?.message || "Lỗi kết nối Google Search Console API.",
    };
  }
}
