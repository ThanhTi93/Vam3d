import crypto from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { desc, eq, inArray, or, sql } from "drizzle-orm";
import type { AnyPgColumn, AnyPgTable } from "drizzle-orm/pg-core";
import { db, schema } from "@/lib/db";
import {
  notifyTelegramNewEpisode,
  notifyTelegramNewGallery,
} from "@/lib/telegram";

export const dynamic = "force-dynamic";

const ALLOWED_CMS_COLLECTIONS = new Set([
  "movies",
  "categories",
  "characters",
  "authors",
  "episodes",
  "ai_galleries",
  "collections",
  "plans",
]);

const COLLECTION_MEDIA_SCHEMAS: Record<
  string,
  {
    mediaEndpoint: string;
    mediaFields: Array<{
      key: string;
      type: "image" | "image_gallery" | "video";
      label: string;
      aspect?: string;
      allowLogo?: boolean;
      maxFiles?: number;
      uploadMode?: "direct" | "presign";
    }>;
  }
> = {
  movies: {
    mediaEndpoint: "/api/cms/media",
    mediaFields: [
      { key: "imgUrl", type: "image", label: "Poster phim (R2)", aspect: "2:3", allowLogo: false, uploadMode: "direct" },
    ],
  },
  characters: {
    mediaEndpoint: "/api/cms/media",
    mediaFields: [
      { key: "imgUrl", type: "image", label: "Ảnh nhân vật (R2)", aspect: "2:3", allowLogo: false, uploadMode: "direct" },
    ],
  },
  episodes: {
    mediaEndpoint: "/api/cms/media",
    mediaFields: [
      { key: "banner", type: "image", label: "Ảnh banner tập phim (16:9 R2)", aspect: "16:9", allowLogo: false, uploadMode: "direct" },
      { key: "url", type: "video", label: "Video tập phim (MP4 lên R2 hoặc link CDN)", uploadMode: "presign" },
    ],
  },
  ai_galleries: {
    mediaEndpoint: "/api/cms/media",
    mediaFields: [
      { key: "images", type: "image_gallery", label: "Bộ ảnh AI (chọn nhiều ảnh / cả thư mục lên R2)", maxFiles: 60, allowLogo: false, uploadMode: "direct" },
    ],
  },
  categories: { mediaEndpoint: "/api/cms/media", mediaFields: [] },
  authors: { mediaEndpoint: "/api/cms/media", mediaFields: [] },
  collections: { mediaEndpoint: "/api/cms/media", mediaFields: [] },
  plans: { mediaEndpoint: "/api/cms/media", mediaFields: [] },
};

const EXCLUDED_TABLES = [
  "accounts",
  "payments",
  "user_subscriptions",
  "password_resets",
  "watch_history",
  "traffic_logs",
  "system_settings",
  "comments",
  "like",
  "favorites",
];

const cfSymbol = Symbol.for("__cloudflare-context__");

function getEnvVar(name: string): string {
  try {
    const cf = (globalThis as Record<symbol, unknown>)[cfSymbol] as
      | { env?: Record<string, unknown> }
      | undefined;
    const cfVal = cf?.env?.[name];
    if (typeof cfVal === "string" && cfVal.trim()) {
      return cfVal.trim();
    }
  } catch {
    // Fallback to process.env
  }
  return process.env[name]?.trim() ?? "";
}

function isLocalhostUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "::1";
  } catch {
    return false;
  }
}

function getSiteUrl(req?: Request): string {
  const configured = getEnvVar("NEXT_PUBLIC_SITE_URL");
  if (configured && !isLocalhostUrl(configured)) {
    return configured.replace(/\/+$/, "");
  }
  if (req) {
    const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = forwardedHost || req.headers.get("host")?.trim();
    if (host && !host.startsWith("localhost") && !host.startsWith("127.0.0.1") && !host.startsWith("0.0.0.0")) {
      const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
      return `${proto}://${host}`.replace(/\/+$/, "");
    }
  }
  return "https://www.vam3dhentai.online";
}

function isAuthorized(req: Request): boolean {
  const expected = getEnvVar("CMS_API_TOKEN");
  if (!expected) return false;

  const authHeader = req.headers.get("authorization") ?? "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerToken = req.headers.get("x-cms-api-key")?.trim() ?? "";
  const token = bearerToken || headerToken;

  if (!token || token.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

function toVietnameseSlug(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
  return base || `item-${Date.now()}`;
}

function toOptionalString(val: unknown): string | undefined {
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed ? trimmed : undefined;
  }
  return undefined;
}

function toNullableString(val: unknown): string | null | undefined {
  if (val === null) return null;
  if (typeof val === "string") return val.trim();
  return undefined;
}

function toOptionalInt(val: unknown): number | undefined {
  if (typeof val === "number" && Number.isFinite(val)) return Math.trunc(val);
  if (typeof val === "string" && val.trim() !== "") {
    const parsed = Number.parseInt(val.trim(), 10);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function toStatusInt(val: unknown): number | undefined {
  if (val === "published" || val === "active" || val === true) return 1;
  if (val === "draft" || val === "inactive" || val === false) return 0;
  return toOptionalInt(val);
}

function buildPublicUrl(
  collection: string,
  slug?: string | null,
  id?: number | string,
  req?: Request,
): string {
  const siteUrl = getSiteUrl(req);
  const cleanSlug = slug?.trim();
  switch (collection) {
    case "movies":
      return cleanSlug ? `${siteUrl}/movie/${cleanSlug}` : `${siteUrl}/movie/${id ?? ""}`;
    case "categories":
      return cleanSlug ? `${siteUrl}/${cleanSlug}` : siteUrl;
    case "characters":
      return cleanSlug ? `${siteUrl}/nhan-vat/${cleanSlug}` : `${siteUrl}/nhan-vat`;
    case "authors":
      return cleanSlug ? `${siteUrl}/tac-gia/${cleanSlug}` : `${siteUrl}/tac-gia`;
    case "actors":
      return `${siteUrl}/dien-vien`;
    case "ai_galleries":
      return cleanSlug ? `${siteUrl}/gallery/${cleanSlug}` : `${siteUrl}/gallery`;
    case "collections":
      return `${siteUrl}/gallery`;
    case "episodes":
      return `${siteUrl}/tap-phim`;
    case "plans":
      return `${siteUrl}/upgrade`;
    default:
      return siteUrl;
  }
}

function revalidatePublicCache(collection: string, slug?: string | null) {
  try {
    revalidatePath("/");
    revalidatePath("/sitemap.xml");
    revalidateTag("movies:all", "default");
    revalidateTag("movies:hot", "default");
    revalidateTag("movies:top", "default");
    revalidateTag("categories:all", "default");
    revalidateTag("plans:all", "default");
    revalidateTag("episodes:latest", "default");
    revalidateTag("galleries:latest", "default");

    if (collection === "movies" && slug) {
      revalidatePath(`/movie/${slug}`);
      revalidateTag(`movie:detail-${slug}`, "default");
    } else if (collection === "categories" && slug) {
      revalidatePath(`/${slug}`);
      revalidateTag(`movies:category-${slug}`, "default");
    } else if (collection === "characters") {
      revalidatePath("/nhan-vat");
      if (slug) revalidatePath(`/nhan-vat/${slug}`);
    } else if (collection === "authors") {
      revalidatePath("/tac-gia");
      if (slug) revalidatePath(`/tac-gia/${slug}`);
    } else if (collection === "actors") {
      revalidatePath("/dien-vien");
    } else if (collection === "ai_galleries" || collection === "collections") {
      revalidatePath("/gallery");
      if (slug) revalidatePath(`/gallery/${slug}`);
    } else if (collection === "episodes") {
      revalidatePath("/tap-phim");
    } else if (collection === "plans") {
      revalidatePath("/upgrade");
    }
  } catch {
    // Non-fatal outside request cache
  }
}

function extractPayloadForCollection(
  col: string,
  raw: Record<string, unknown>,
  isCreate: boolean,
): Record<string, unknown> {
  const name = toOptionalString(raw.name ?? raw.title);
  const rawSlug = toOptionalString(raw.slug);
  const slug = rawSlug
    ? toVietnameseSlug(rawSlug)
    : isCreate && name
      ? toVietnameseSlug(name)
      : undefined;
  const description = toNullableString(raw.description ?? raw.content ?? raw.summary);
  const imgUrl = toNullableString(raw.imgUrl ?? raw.img_url ?? raw.thumbnail_url ?? raw.og_image);
  const status = toStatusInt(raw.status);

  const out: Record<string, unknown> = {};
  if (name !== undefined) out.name = name;
  if (slug !== undefined) out.slug = slug;

  switch (col) {
    case "movies": {
      if (description !== undefined) out.description = description;
      if (imgUrl !== undefined) out.imgUrl = imgUrl;
      const idAuthor = toOptionalInt(raw.idAuthor ?? raw.id_author);
      if (idAuthor !== undefined) out.idAuthor = idAuthor;
      const displayOrder = toOptionalInt(raw.displayOrder ?? raw.display_order);
      if (displayOrder !== undefined) out.displayOrder = displayOrder;
      if (status !== undefined) out.status = status;
      break;
    }
    case "categories": {
      if (description !== undefined) out.description = description;
      if (status !== undefined) out.status = status;
      break;
    }
    case "characters": {
      if (description !== undefined) out.description = description;
      if (imgUrl !== undefined) out.imgUrl = imgUrl;
      const nameEn = toNullableString(raw.nameEn ?? raw.name_en);
      if (nameEn !== undefined) out.nameEn = nameEn;
      const nameZh = toNullableString(raw.nameZh ?? raw.name_zh);
      if (nameZh !== undefined) out.nameZh = nameZh;
      const idMovie = toOptionalInt(raw.idMovie ?? raw.id_movie);
      if (idMovie !== undefined) out.idMovie = idMovie;
      if (status !== undefined) out.status = status;
      break;
    }
    case "authors": {
      if (description !== undefined) out.description = description;
      if (status !== undefined) out.status = status;
      break;
    }
    case "actors": {
      if (description !== undefined) out.description = description;
      if (imgUrl !== undefined) out.imgUrl = imgUrl;
      if (status !== undefined) out.status = status;
      break;
    }
    case "episodes": {
      const banner = toNullableString(raw.banner ?? raw.imgUrl ?? raw.img_url);
      if (banner !== undefined) out.banner = banner;
      const idMovie = toOptionalInt(raw.idMovie ?? raw.id_movie);
      if (idMovie !== undefined) out.idMovie = idMovie;
      const idPlan = toOptionalInt(raw.idPlan ?? raw.id_plan);
      if (idPlan !== undefined) out.idPlan = idPlan;
      const url = toNullableString(raw.url);
      if (url !== undefined) out.url = url;
      const duration = toOptionalInt(raw.duration);
      if (duration !== undefined) out.duration = duration;
      if (status !== undefined) out.status = status;
      break;
    }
    case "ai_galleries": {
      if (description !== undefined) out.description = description;
      const idMovie = toOptionalInt(raw.idMovie ?? raw.id_movie);
      if (idMovie !== undefined) out.idMovie = idMovie;
      const idPlan = toOptionalInt(raw.idPlan ?? raw.id_plan);
      if (idPlan !== undefined) out.idPlan = idPlan;
      if (status !== undefined) out.status = status;
      break;
    }
    case "collections": {
      // Only name + slug
      break;
    }
    case "plans": {
      const level = toOptionalInt(raw.level);
      if (level !== undefined) out.level = level;
      const priceRaw = raw.priceMonth ?? raw.price_month;
      if (typeof priceRaw === "number" && Number.isFinite(priceRaw)) {
        out.priceMonth = priceRaw.toFixed(2);
      } else if (typeof priceRaw === "string" && priceRaw.trim() !== "") {
        out.priceMonth = priceRaw.trim();
      }
      if (status !== undefined) out.status = status;
      break;
    }
  }

  return out;
}

function getR2FolderForCollection(col: string): string {
  switch (col) {
    case "movies":
      return "movies";
    case "episodes":
      return "banners";
    case "characters":
      return "characters";
    case "actors":
      return "actors";
    default:
      return "general";
  }
}

async function uploadDataUriImageToR2(
  dataUri: string,
  col: string,
  slugHint?: string,
): Promise<string | null> {
  const match = dataUri.match(
    /^data:image\/(webp|png|jpeg|jpg|gif);base64,([A-Za-z0-9+/=]+)$/i,
  );
  if (!match) return null;

  const accountId = getEnvVar("R2_ACCOUNT_ID");
  const accessKeyId = getEnvVar("R2_ACCESS_KEY_ID");
  const secretAccessKey = getEnvVar("R2_SECRET_ACCESS_KEY");
  const bucketName = getEnvVar("R2_BUCKET_NAME");
  const r2Domain = (
    getEnvVar("NEXT_PUBLIC_R2_PUBLIC_DOMAIN") || getEnvVar("R2_PUBLIC_DOMAIN")
  )
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName || !r2Domain) {
    return null;
  }

  const rawExt = match[1].toLowerCase();
  const ext = rawExt === "jpeg" ? "jpg" : rawExt;
  const contentType = `image/${rawExt === "jpg" ? "jpeg" : rawExt}`;
  const buffer = Buffer.from(match[2], "base64");
  const folder = getR2FolderForCollection(col);
  const safeSlug = toVietnameseSlug(slugHint || col).slice(0, 60);
  const key = `${folder}/${Date.now()}_${safeSlug}.${ext}`;

  const s3 = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  await s3.send(
    new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  // Best-effort 520px mobile thumbnail on Node.js VPS for movies & banners
  if (folder === "movies" || folder === "banners") {
    try {
      const sharpMod = (await import("sharp")).default;
      const thumbBuffer = await sharpMod(buffer)
        .resize({ width: 520, withoutEnlargement: true })
        .webp({ quality: 78, effort: 5 })
        .toBuffer();
      const thumbKey = key.replace(/\.(webp|png|jpe?g|gif)$/i, ".thumb.webp");
      await s3.send(
        new PutObjectCommand({
          Bucket: bucketName,
          Key: thumbKey,
          Body: thumbBuffer,
          ContentType: "image/webp",
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );
    } catch {
      // Non-fatal (e.g. Cloudflare Workers isolate without native sharp)
    }
  }

  return `https://${r2Domain}/${key}`;
}

async function resolveCmsImageFields(
  col: string,
  cleanData: Record<string, unknown>,
): Promise<void> {
  const slugHint =
    (typeof cleanData.slug === "string" && cleanData.slug) ||
    (typeof cleanData.name === "string" && cleanData.name) ||
    col;

  for (const field of ["imgUrl", "banner"] as const) {
    const val = cleanData[field];
    if (typeof val !== "string" || !val.trim()) continue;
    const trimmed = val.trim();

    if (trimmed.startsWith("data:image/")) {
      const r2Url = await uploadDataUriImageToR2(trimmed, col, slugHint);
      if (r2Url) {
        cleanData[field] = r2Url;
      } else {
        // Prevent varchar(500) overflow if R2 is not configured
        delete cleanData[field];
      }
    } else if (trimmed.length > 500) {
      delete cleanData[field];
    }
  }
}

async function insertIntoCollection(col: string, cleanData: Record<string, unknown>) {
  switch (col) {
    case "movies": {
      const [row] = await db
        .insert(schema.movies)
        .values(cleanData as typeof schema.movies.$inferInsert)
        .returning();
      return row;
    }
    case "categories": {
      const [row] = await db
        .insert(schema.categories)
        .values(cleanData as typeof schema.categories.$inferInsert)
        .returning();
      return row;
    }
    case "characters": {
      const [row] = await db
        .insert(schema.characters)
        .values(cleanData as typeof schema.characters.$inferInsert)
        .returning();
      return row;
    }
    case "authors": {
      const [row] = await db
        .insert(schema.authors)
        .values(cleanData as typeof schema.authors.$inferInsert)
        .returning();
      return row;
    }
    case "actors": {
      const [row] = await db
        .insert(schema.actors)
        .values(cleanData as typeof schema.actors.$inferInsert)
        .returning();
      return row;
    }
    case "episodes": {
      const [row] = await db
        .insert(schema.episodes)
        .values(cleanData as typeof schema.episodes.$inferInsert)
        .returning();
      return row;
    }
    case "ai_galleries": {
      const [row] = await db
        .insert(schema.aiGalleries)
        .values(cleanData as typeof schema.aiGalleries.$inferInsert)
        .returning();
      return row;
    }
    case "collections": {
      const [row] = await db
        .insert(schema.collections)
        .values(cleanData as typeof schema.collections.$inferInsert)
        .returning();
      return row;
    }
    case "plans": {
      const [row] = await db
        .insert(schema.plans)
        .values(cleanData as typeof schema.plans.$inferInsert)
        .returning();
      return row;
    }
    default:
      return null;
  }
}

async function updateInCollection(
  col: string,
  target: { id?: number; slug?: string },
  cleanData: Record<string, unknown>,
) {
  switch (col) {
    case "movies": {
      const whereClause =
        target.id !== undefined
          ? eq(schema.movies.id, target.id)
          : eq(schema.movies.slug, target.slug!);
      const [row] = await db
        .update(schema.movies)
        .set(cleanData as Partial<typeof schema.movies.$inferInsert>)
        .where(whereClause)
        .returning();
      return row;
    }
    case "categories": {
      const whereClause =
        target.id !== undefined
          ? eq(schema.categories.id, target.id)
          : eq(schema.categories.slug, target.slug!);
      const [row] = await db
        .update(schema.categories)
        .set(cleanData as Partial<typeof schema.categories.$inferInsert>)
        .where(whereClause)
        .returning();
      return row;
    }
    case "characters": {
      const whereClause =
        target.id !== undefined
          ? eq(schema.characters.id, target.id)
          : eq(schema.characters.slug, target.slug!);
      const [row] = await db
        .update(schema.characters)
        .set(cleanData as Partial<typeof schema.characters.$inferInsert>)
        .where(whereClause)
        .returning();
      return row;
    }
    case "authors": {
      const whereClause =
        target.id !== undefined
          ? eq(schema.authors.id, target.id)
          : eq(schema.authors.slug, target.slug!);
      const [row] = await db
        .update(schema.authors)
        .set(cleanData as Partial<typeof schema.authors.$inferInsert>)
        .where(whereClause)
        .returning();
      return row;
    }
    case "actors": {
      const whereClause =
        target.id !== undefined
          ? eq(schema.actors.id, target.id)
          : eq(schema.actors.slug, target.slug!);
      const [row] = await db
        .update(schema.actors)
        .set(cleanData as Partial<typeof schema.actors.$inferInsert>)
        .where(whereClause)
        .returning();
      return row;
    }
    case "episodes": {
      const whereClause =
        target.id !== undefined
          ? eq(schema.episodes.id, target.id)
          : eq(schema.episodes.slug, target.slug!);
      const [row] = await db
        .update(schema.episodes)
        .set(cleanData as Partial<typeof schema.episodes.$inferInsert>)
        .where(whereClause)
        .returning();
      return row;
    }
    case "ai_galleries": {
      const whereClause =
        target.id !== undefined
          ? eq(schema.aiGalleries.id, target.id)
          : eq(schema.aiGalleries.slug, target.slug!);
      const [row] = await db
        .update(schema.aiGalleries)
        .set(cleanData as Partial<typeof schema.aiGalleries.$inferInsert>)
        .where(whereClause)
        .returning();
      return row;
    }
    case "collections": {
      const whereClause =
        target.id !== undefined
          ? eq(schema.collections.id, target.id)
          : eq(schema.collections.slug, target.slug!);
      const [row] = await db
        .update(schema.collections)
        .set(cleanData as Partial<typeof schema.collections.$inferInsert>)
        .where(whereClause)
        .returning();
      return row;
    }
    case "plans": {
      const whereClause =
        target.id !== undefined
          ? eq(schema.plans.id, target.id)
          : eq(schema.plans.slug, target.slug!);
      const [row] = await db
        .update(schema.plans)
        .set(cleanData as Partial<typeof schema.plans.$inferInsert>)
        .where(whereClause)
        .returning();
      return row;
    }
    default:
      return null;
  }
}

async function findExistingMatches(
  col: string,
  names: string[],
  slugs: string[],
): Promise<Array<{ id: number; name: string | null; slug: string | null }>> {
  const lowerNames = Array.from(
    new Set(names.map((n) => n.trim().toLowerCase()).filter(Boolean)),
  ).slice(0, 60);
  const cleanSlugs = Array.from(
    new Set(
      [
        ...slugs.map((s) => toVietnameseSlug(s)),
        ...names.map((n) => toVietnameseSlug(n)),
      ].filter(Boolean),
    ),
  ).slice(0, 80);

  if (lowerNames.length === 0 && cleanSlugs.length === 0) return [];

  const buildMatch = async (
    table: AnyPgTable & { id: AnyPgColumn; name: AnyPgColumn; slug: AnyPgColumn },
  ): Promise<Array<{ id: number; name: string | null; slug: string | null }>> => {
    const conds = [];
    if (cleanSlugs.length > 0) {
      conds.push(inArray(table.slug, cleanSlugs));
    }
    if (lowerNames.length > 0) {
      conds.push(inArray(sql`lower(${table.name})`, lowerNames));
    }
    if (conds.length === 0) return [];
    const whereClause = conds.length === 1 ? conds[0] : or(...conds);
    const rows = await db
      .select({ id: table.id, name: table.name, slug: table.slug })
      .from(table)
      .where(whereClause)
      .limit(50);
    return rows.map((r) => ({
      id: Number(r.id),
      name: typeof r.name === "string" ? r.name : null,
      slug: typeof r.slug === "string" ? r.slug : null,
    }));
  };

  switch (col) {
    case "movies":
      return buildMatch(schema.movies);
    case "categories":
      return buildMatch(schema.categories);
    case "characters":
      return buildMatch(schema.characters);
    case "authors":
      return buildMatch(schema.authors);
    case "actors":
      return buildMatch(schema.actors);
    case "episodes":
      return buildMatch(schema.episodes);
    case "ai_galleries":
      return buildMatch(schema.aiGalleries);
    case "collections":
      return buildMatch(schema.collections);
    case "plans":
      return buildMatch(schema.plans);
    default:
      return [];
  }
}

/**
 * Standard Custom Website CMS API v1 (AI Marketing OS Compatible)
 * - GET   /api/cms/posts         -> Health check (?sync=1 for full public catalog, ?list=1 for latest movies)
 * - POST  /api/cms/posts         -> Insert into any allowlisted public collection
 * - PATCH /api/cms/posts         -> Update an existing record in any allowlisted public collection
 */
export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);

  if (searchParams.get("check") === "1") {
    const col = (searchParams.get("collection") ?? "").trim().toLowerCase();
    if (!ALLOWED_CMS_COLLECTIONS.has(col)) {
      return NextResponse.json(
        { error: `Collection '${col}' is not allowed or is protected` },
        { status: 403 },
      );
    }
    const rawNames = (searchParams.get("names") ?? searchParams.get("q") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const rawSlugs = (searchParams.get("slugs") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      const matches = await findExistingMatches(col, rawNames, rawSlugs);
      return NextResponse.json({ ok: true, collection: col, matches });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to check duplicates" },
        { status: 500 },
      );
    }
  }

  if (searchParams.get("sync") === "1") {
    try {
      const [
        moviesRows,
        categoriesRows,
        charactersRows,
        authorsRows,
        episodesRows,
        galleriesRows,
        collectionsRows,
        plansRows,
      ] = await Promise.all([
        db.select().from(schema.movies).orderBy(desc(schema.movies.createdAt)).limit(100),
        db.select().from(schema.categories).limit(100),
        db.select().from(schema.characters).orderBy(desc(schema.characters.id)).limit(100),
        db.select().from(schema.authors).limit(100),
        db
          .select({
            id: schema.episodes.id,
            name: schema.episodes.name,
            slug: schema.episodes.slug,
            banner: schema.episodes.banner,
            idMovie: schema.episodes.idMovie,
            status: schema.episodes.status,
            idPlan: schema.episodes.idPlan,
            views: schema.episodes.views,
            duration: schema.episodes.duration,
            createdAt: schema.episodes.createdAt,
          })
          .from(schema.episodes)
          .orderBy(desc(schema.episodes.createdAt))
          .limit(100),
        db
          .select()
          .from(schema.aiGalleries)
          .orderBy(desc(schema.aiGalleries.createdAt))
          .limit(100),
        db
          .select()
          .from(schema.collections)
          .orderBy(desc(schema.collections.createdAt))
          .limit(100),
        db.select().from(schema.plans).limit(50),
      ]);

      return NextResponse.json({
        ok: true,
        siteName: "vam3dhentai.online",
        excludedTables: EXCLUDED_TABLES,
        mediaEndpoint: "/api/cms/media",
        collectionSchemas: COLLECTION_MEDIA_SCHEMAS,
        collections: {
          movies: moviesRows,
          categories: categoriesRows,
          characters: charactersRows,
          authors: authorsRows,
          episodes: episodesRows,
          ai_galleries: galleriesRows,
          collections: collectionsRows,
          plans: plansRows,
        },
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to sync CMS collections" },
        { status: 500 },
      );
    }
  }

  if (searchParams.get("list") === "1") {
    try {
      const latestMovies = await db
        .select({
          id: schema.movies.id,
          title: schema.movies.name,
          slug: schema.movies.slug,
          status: schema.movies.status,
          published_at: schema.movies.createdAt,
        })
        .from(schema.movies)
        .orderBy(desc(schema.movies.createdAt))
        .limit(50);
      return NextResponse.json({ ok: true, posts: latestMovies });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to list items" },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({
    ok: true,
    status: "healthy",
    cms: "vam3dhentai.online",
    version: "v1",
    collections: Array.from(ALLOWED_CMS_COLLECTIONS),
  });
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    collection?: string;
    data?: Record<string, unknown>;
    title?: string;
    content?: string;
    slug?: string;
    status?: string;
    meta?: Record<string, unknown>;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const col = (body.collection?.trim().toLowerCase() || "movies").replace(
    /^blog_posts$/,
    "movies",
  );
  if (!ALLOWED_CMS_COLLECTIONS.has(col)) {
    return NextResponse.json(
      { error: `Collection '${col}' is not allowed or is protected` },
      { status: 403 },
    );
  }

  const rawData: Record<string, unknown> =
    body.data && typeof body.data === "object"
      ? body.data
      : {
          name: body.title,
          description: body.content,
          slug: body.slug,
          status: body.status,
          imgUrl:
            (body.meta?.ogImage as string | undefined) ??
            ((body.meta?.visualBrief as Record<string, unknown> | undefined)?.imageUrl as
              | string
              | undefined),
        };

  const cleanData = extractPayloadForCollection(col, rawData, true);
  if (Object.keys(cleanData).length === 0) {
    return NextResponse.json({ error: "Missing fields in data" }, { status: 400 });
  }
  if (col !== "episodes" && !cleanData.name) {
    return NextResponse.json(
      { error: `Missing required field 'name' for collection '${col}'` },
      { status: 400 },
    );
  }

  try {
    // Hard full-DB duplicate guard (scales to 100k+ rows via indexed SQL lookup)
    const candidateName = typeof cleanData.name === "string" ? cleanData.name : "";
    const candidateSlug = typeof cleanData.slug === "string" ? cleanData.slug : "";
    if (candidateName || candidateSlug) {
      const existingMatches = await findExistingMatches(
        col,
        candidateName ? [candidateName] : [],
        candidateSlug ? [candidateSlug] : [],
      );
      if (existingMatches.length > 0) {
        const dup = existingMatches[0];
        return NextResponse.json(
          {
            error: `Bản ghi "${dup.name ?? candidateName}" đã tồn tại trong bảng '${col}' (ID: ${dup.id}, slug: ${dup.slug ?? candidateSlug}). Vui lòng dùng chức năng Cập nhật (PATCH) thay vì thêm mới.`,
            duplicate: true,
            existingId: String(dup.id),
            existingSlug: dup.slug,
          },
          { status: 409 },
        );
      }
    }

    await resolveCmsImageFields(col, cleanData);
    const insertedRow = await insertIntoCollection(col, cleanData);
    if (!insertedRow) {
      return NextResponse.json({ error: `Failed to insert into ${col}` }, { status: 500 });
    }

    // Auto-sync gallery child images & character links when creating ai_galleries
    if (col === "ai_galleries") {
      const rawImages = rawData.images ?? rawData.imageUrls;
      if (Array.isArray(rawImages)) {
        const validUrls = rawImages
          .filter((u): u is string => typeof u === "string" && /^https?:\/\//i.test(u.trim()))
          .map((u) => u.trim())
          .slice(0, 100);
        if (validUrls.length > 0) {
          await db.insert(schema.aiImages).values(
            validUrls.map((imgUrl) => ({
              idGallery: insertedRow.id,
              imgUrl,
              status: 1,
            })),
          );
        }
      }
      const rawCharIds = rawData.characterIds;
      if (Array.isArray(rawCharIds)) {
        const validCharIds = rawCharIds
          .map((id) => toOptionalInt(id))
          .filter((id): id is number => id !== undefined && id > 0);
        if (validCharIds.length > 0) {
          await db.insert(schema.galleryCharacter).values(
            validCharIds.map((idCharacter) => ({
              idGallery: insertedRow.id,
              idCharacter,
            })),
          );
        }
      }
    }

    const rowSlug = "slug" in insertedRow ? (insertedRow.slug as string | null) : null;
    revalidatePublicCache(col, rowSlug);

    if (col === "episodes") {
      const epRec = insertedRow as {
        id: number;
        name?: string | null;
        slug?: string | null;
        banner?: string | null;
        idMovie?: number | null;
      };
      void (async () => {
        try {
          let movieName: string | null = null;
          let movieSlug: string | null = null;
          let movieImg: string | null = null;
          if (epRec.idMovie) {
            const m = await db.query.movies.findFirst({
              where: (mt, { eq: eqFn }) => eqFn(mt.id, epRec.idMovie!),
              columns: { name: true, slug: true, imgUrl: true },
            });
            movieName = m?.name ?? null;
            movieSlug = m?.slug ?? null;
            movieImg = m?.imgUrl ?? null;
          }
          await notifyTelegramNewEpisode({
            movieName,
            movieSlug,
            movieId: epRec.idMovie ?? null,
            episodeName: epRec.name || `Tập ${epRec.id}`,
            episodeSlug: epRec.slug ?? null,
            bannerUrl: epRec.banner || movieImg,
          });
        } catch {
          // Non-fatal
        }
      })();
    } else if (col === "ai_galleries") {
      const galRec = insertedRow as {
        id: number;
        name?: string | null;
        slug?: string | null;
      };
      const uploadedImages = Array.isArray(rawData.images)
        ? rawData.images.filter((u): u is string => typeof u === "string" && u.trim().length > 0)
        : [];
      void notifyTelegramNewGallery({
        galleryName: galRec.name || `Bộ Sưu Tập #${galRec.id}`,
        gallerySlug: galRec.slug ?? null,
        galleryId: galRec.id,
        coverUrl: uploadedImages[0] ?? null,
        imageCount: uploadedImages.length,
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        ok: true,
        collection: col,
        id: String(insertedRow.id),
        slug: rowSlug,
        url: buildPublicUrl(col, rowSlug, insertedRow.id, req),
        item: insertedRow,
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : `Failed to insert into ${col}` },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    collection?: string;
    id?: string | number;
    slug?: string;
    data?: Record<string, unknown>;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const col = (body.collection ?? "movies").trim().toLowerCase();
  if (!ALLOWED_CMS_COLLECTIONS.has(col)) {
    return NextResponse.json(
      { error: `Collection '${col}' is not allowed or is protected` },
      { status: 403 },
    );
  }

  if (!body.data || typeof body.data !== "object") {
    return NextResponse.json({ error: "Missing data payload" }, { status: 400 });
  }

  const numericId = toOptionalInt(body.id);
  const targetSlug = toOptionalString(body.slug);
  if (numericId === undefined && !targetSlug) {
    return NextResponse.json({ error: "Missing target id or slug" }, { status: 400 });
  }

  const cleanData = extractPayloadForCollection(col, body.data, false);
  if (Object.keys(cleanData).length === 0) {
    return NextResponse.json({ error: "No updatable fields provided" }, { status: 400 });
  }

  try {
    await resolveCmsImageFields(col, cleanData);
    const updatedRow = await updateInCollection(
      col,
      { id: numericId, slug: targetSlug },
      cleanData,
    );
    if (!updatedRow) {
      return NextResponse.json(
        { error: `Record not found in collection '${col}'` },
        { status: 404 },
      );
    }

    if (col === "ai_galleries") {
      const rawImages = body.data.images ?? body.data.imageUrls;
      if (Array.isArray(rawImages)) {
        const validUrls = rawImages
          .filter((u): u is string => typeof u === "string" && /^https?:\/\//i.test(u.trim()))
          .map((u) => u.trim())
          .slice(0, 100);
        if (validUrls.length > 0) {
          await db.insert(schema.aiImages).values(
            validUrls.map((imgUrl) => ({
              idGallery: updatedRow.id,
              imgUrl,
              status: 1,
            })),
          );
        }
      }
    }

    const rowSlug = "slug" in updatedRow ? (updatedRow.slug as string | null) : null;
    revalidatePublicCache(col, rowSlug);

    return NextResponse.json({
      ok: true,
      collection: col,
      id: String(updatedRow.id),
      slug: rowSlug,
      url: buildPublicUrl(col, rowSlug, updatedRow.id, req),
      item: updatedRow,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : `Failed to update ${col}` },
      { status: 500 },
    );
  }
}
