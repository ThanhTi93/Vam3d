import fs from "fs";
import dotenv from "dotenv";
import postgres from "postgres";

const cfg = dotenv.parse(fs.readFileSync(".env.local"));
const sql = postgres(cfg.DATABASE_URL, { prepare: false, ssl: { rejectUnauthorized: false } });
const total = await sql`SELECT count(*)::int AS c FROM ai_images`;
const galleries = await sql`SELECT count(*)::int AS c FROM ai_galleries`;
const sample = await sql`SELECT img_url FROM ai_images LIMIT 3`;
console.log("ai_images:", total[0].c, "ai_galleries:", galleries[0].c);
console.log(sample.map((s) => s.img_url));
await sql.end();
