import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createR2PresignedUploadUrl } from "@/lib/r2";

export const dynamic = "force-dynamic";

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

function toSafeSlug(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return base || `media-${Date.now()}`;
}

function resolveR2Folder(collection: string, fieldKey?: string, isVideo?: boolean): string {
  const col = collection.trim().toLowerCase();
  const field = (fieldKey ?? "").trim().toLowerCase();
  if (isVideo) return "videos";
  if (col === "episodes" && field === "banner") return "banners";
  if (col === "movies") return "movies";
  if (col === "characters") return "characters";
  if (col === "actors") return "actors";
  if (col === "ai_galleries" || col === "collections") return "galleries";
  return "general";
}

/**
 * Universal Website CMS Media Endpoint (AI Marketing OS Compatible)
 * - POST (application/json, mode="presign") -> Issues Cloudflare R2 Pre-signed PUT URL for large videos/files
 * - POST (multipart/form-data, file=File)   -> Uploads image/gallery/media directly to Cloudflare R2
 */
export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const contentTypeHeader = req.headers.get("content-type") ?? "";

  // Mode 1: JSON Pre-signed URL request (for large videos or direct browser-to-R2 uploads)
  if (contentTypeHeader.includes("application/json")) {
    let body: {
      mode?: string;
      filename?: string;
      contentType?: string;
      collection?: string;
      fieldKey?: string;
    };
    try {
      body = (await req.json()) as typeof body;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const filename = (body.filename ?? "").trim();
    if (!filename) {
      return NextResponse.json({ error: "Missing filename" }, { status: 400 });
    }
    const contentType = (body.contentType ?? "application/octet-stream").trim();
    const isVideo = contentType.startsWith("video/");
    const folder = resolveR2Folder(body.collection ?? "general", body.fieldKey, isVideo);

    const extMatch = filename.match(/\.([a-zA-Z0-9]+)$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : isVideo ? "mp4" : "webp";
    const baseName = toSafeSlug(filename.replace(/\.[a-zA-Z0-9]+$/, ""));
    const key = `${folder}/${Date.now()}_${baseName}.${ext}`;

    const presigned = await createR2PresignedUploadUrl(key, contentType, 7200);
    if (!presigned) {
      return NextResponse.json(
        { error: "Cloudflare R2 is not configured on this server." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      mode: "presign",
      presignedUrl: presigned.presignedUrl,
      url: presigned.publicUrl,
      publicUrl: presigned.publicUrl,
      key: presigned.key,
    });
  }

  // Mode 2: Multipart direct upload (single image, gallery images, or small media)
  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file field" }, { status: 400 });
  }

  const collection = String(formData.get("collection") ?? "general");
  const fieldKey = String(formData.get("fieldKey") ?? "");
  const isVideo = (file.type || "").startsWith("video/");
  const folder = resolveR2Folder(collection, fieldKey, isVideo);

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
    return NextResponse.json(
      { error: "Cloudflare R2 credentials are not configured on this server." },
      { status: 500 },
    );
  }

  const originalName = file.name || (isVideo ? "video.mp4" : "image.webp");
  const extMatch = originalName.match(/\.([a-zA-Z0-9]+)$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : isVideo ? "mp4" : "webp";
  const baseName = toSafeSlug(originalName.replace(/\.[a-zA-Z0-9]+$/, ""));
  const key = `${folder}/${Date.now()}_${baseName}.${ext}`;

  try {
    const rawBuffer = Buffer.from(await file.arrayBuffer());
    const s3 = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    });

    await s3.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: rawBuffer,
        ContentType: file.type || (isVideo ? "video/mp4" : "image/webp"),
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );

    // Best-effort 520px mobile thumbnail for movies & banners
    if (
      !isVideo &&
      (folder === "movies" || folder === "banners") &&
      /\.(webp|png|jpe?g)$/i.test(key) &&
      !key.endsWith(".thumb.webp")
    ) {
      try {
        const sharpMod = (await import("sharp")).default;
        const thumbBuffer = await sharpMod(rawBuffer)
          .resize({ width: 520, withoutEnlargement: true })
          .webp({ quality: 78, effort: 5 })
          .toBuffer();
        const thumbKey = key.replace(/\.(webp|png|jpe?g)$/i, ".thumb.webp");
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
        // Non-fatal
      }
    }

    const publicUrl = `https://${r2Domain}/${key}`;
    return NextResponse.json({
      ok: true,
      mode: "direct",
      url: publicUrl,
      publicUrl,
      key,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to upload media to Cloudflare R2" },
      { status: 500 },
    );
  }
}
