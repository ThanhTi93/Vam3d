import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import postgres from "postgres";
import sharp from "sharp";
import { S3Client, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";

const envLocalPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath });
}

const DATABASE_URL = process.env.DATABASE_URL;
const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME;
const R2_PUBLIC_DOMAIN = (
  process.env.NEXT_PUBLIC_R2_PUBLIC_DOMAIN ||
  process.env.R2_PUBLIC_DOMAIN ||
  "pub-990b17b26195410f8d6faba5f800f6bf.r2.dev"
)
  .replace(/^https?:\/\//, "")
  .replace(/\/$/, "");

if (!DATABASE_URL || !R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
  console.error("Missing DATABASE_URL or R2_* env vars");
  process.exit(1);
}

const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
  },
});

const isLocalDb = DATABASE_URL.includes("localhost") || DATABASE_URL.includes("127.0.0.1");
const sql = postgres(DATABASE_URL, {
  prepare: false,
  ssl: isLocalDb ? false : { rejectUnauthorized: false },
});

function resolveUrl(rawUrl) {
  if (!rawUrl) return "";
  let processed = rawUrl.trim();
  const cdnUrl = `https://${R2_PUBLIC_DOMAIN}`;
  if (processed.startsWith("//")) processed = `https:${processed}`;
  processed = processed.replace(/https?:\/\/[a-zA-Z0-9._-]*b-cdn\.net/gi, cdnUrl);
  processed = processed.replace(/https?:\/\/cdn\.vam3dhentai\.online/gi, cdnUrl);
  if (!processed.startsWith("http://") && !processed.startsWith("https://")) {
    processed = `${cdnUrl}${processed.startsWith("/") ? processed : `/${processed}`}`;
  }
  return processed;
}

function getThumbKey(resolvedUrl) {
  try {
    const parsed = new URL(resolvedUrl);
    const key = decodeURIComponent(parsed.pathname).replace(/^\/+/, "");
    if (!key) return null;
    if (
      key.endsWith("display.webp") ||
      key.endsWith("thumb.webp") ||
      key.endsWith("original.png") ||
      key.endsWith(".thumb.webp")
    ) {
      return null;
    }
    if (!/\.(webp|png|jpe?g)$/i.test(key)) return null;
    return key.replace(/\.(webp|png|jpe?g)$/i, ".thumb.webp");
  } catch {
    return null;
  }
}

async function existsOnR2(key) {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key }));
    return true;
  } catch {
    return false;
  }
}

async function main() {
  // Fetch the cover image (first image by id ASC) of every active gallery
  const rows = await sql`
    SELECT DISTINCT ON (g.id)
      g.id as gallery_id,
      i.img_url
    FROM ai_galleries g
    JOIN ai_images i ON i.id_gallery = g.id
    WHERE g.status = 1 AND i.img_url IS NOT NULL AND i.img_url != ''
    ORDER BY g.id DESC, i.id ASC
  `;

  console.log(`Found ${rows.length} active gallery cover images.`);

  let created = 0;
  let skipped = 0;
  let failed = 0;
  let totalOrig = 0;
  let totalThumb = 0;

  const CONCURRENCY = 6;
  let idx = 0;

  async function worker() {
    while (idx < rows.length) {
      const current = rows[idx++];
      const sourceUrl = resolveUrl(current.img_url);
      const thumbKey = getThumbKey(sourceUrl);
      if (!thumbKey) {
        skipped++;
        continue;
      }

      try {
        if (await existsOnR2(thumbKey)) {
          skipped++;
          continue;
        }
        const res = await fetch(sourceUrl, {
          headers: { "User-Agent": "Vam3D-Gallery-Thumb/1.0" },
        });
        if (!res.ok) {
          failed++;
          console.warn(`Failed HTTP ${res.status} for gallery #${current.gallery_id}`);
          continue;
        }
        const origBuf = Buffer.from(await res.arrayBuffer());
        const thumbBuf = await sharp(origBuf)
          .resize({ width: 420, withoutEnlargement: true })
          .webp({ quality: 78, effort: 4 })
          .toBuffer();

        await s3.send(
          new PutObjectCommand({
            Bucket: R2_BUCKET_NAME,
            Key: thumbKey,
            Body: thumbBuf,
            ContentType: "image/webp",
            CacheControl: "public, max-age=31536000, immutable",
          }),
        );

        created++;
        totalOrig += origBuf.length;
        totalThumb += thumbBuf.length;
      } catch (err) {
        failed++;
        console.warn(`Error gallery #${current.gallery_id}:`, err?.message);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  console.log(
    `Done! Created: ${created}, Skipped (already exists/thumb): ${skipped}, Failed: ${failed}`,
  );
  if (totalOrig > 0) {
    const origMB = (totalOrig / 1024 / 1024).toFixed(2);
    const thumbMB = (totalThumb / 1024 / 1024).toFixed(2);
    const savedPct = (((totalOrig - totalThumb) / totalOrig) * 100).toFixed(1);
    console.log(`Total size: ${origMB} MB -> ${thumbMB} MB (saved ${savedPct}%)`);
  }

  await sql.end();
}

main().catch(async (err) => {
  console.error(err);
  await sql.end();
  process.exit(1);
});
