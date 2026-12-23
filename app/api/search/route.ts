import { NextRequest, NextResponse } from "next/server";
import { searchMoviesLean } from "@/lib/db/queries";

export async function GET(req: NextRequest) {
  try {
    const q = (req.nextUrl.searchParams.get("q") || "").trim();
    if (!q) {
      return NextResponse.json({ items: [] });
    }

    const raw = await searchMoviesLean(q, 24);
    const items = (raw || []).map((m: any) => ({
      id: m?.id?.toString() || "",
      slug: m?.slug || "",
      title: m?.name || "",
      originalTitle: "",
      thumbnail: m?.imgUrl || "",
      mobileThumbnail: "",
      banner: m?.imgUrl || "",
      category: "phim-le",
      genres: [],
      rating: 0.0,
      votes: 0,
      year: 2026,
      duration: "—",
      quality: "HD",
      sub: "Vietsub",
      director: "—",
      cast: [],
      description: "",
      videoUrl: "",
      views: m?.views ?? m?.viewCount ?? 0,
      isHot: false,
      displayOrder: m?.displayOrder ?? 0,
      episodeCount: m?.episodeCount ?? 0,
      galleryCount: m?.galleryCount ?? 0,
      episodes: [],
    }));

    return NextResponse.json(
      { items },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  } catch (err) {
    console.error("Error in /api/search:", err);
    return NextResponse.json({ items: [] }, { status: 200 });
  }
}
