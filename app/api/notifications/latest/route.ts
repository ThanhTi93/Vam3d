import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { slugify } from "@/lib/utils";

export const revalidate = 300;

export interface NotificationItem {
  id: string;
  type: "episode" | "gallery";
  title: string;
  subtitle: string;
  href: string;
  image: string | null;
  movieId: string | null;
  createdAt: string;
}

export async function GET() {
  try {
    if (!db) {
      return NextResponse.json({ items: [] });
    }

    const [episodes, galleries] = await Promise.all([
      db.query.episodes.findMany({
        where: eq(schema.episodes.status, 1),
        orderBy: [desc(schema.episodes.id)],
        limit: 8,
        columns: {
          id: true,
          name: true,
          slug: true,
          banner: true,
          idMovie: true,
          createdAt: true,
        },
        with: {
          movie: {
            columns: { id: true, name: true, slug: true, imgUrl: true, status: true },
          },
        },
      }),
      db.query.aiGalleries.findMany({
        where: eq(schema.aiGalleries.status, 1),
        orderBy: [desc(schema.aiGalleries.id)],
        limit: 4,
        columns: {
          id: true,
          name: true,
          slug: true,
          idMovie: true,
          createdAt: true,
        },
        with: {
          images: {
            limit: 1,
            columns: { imgUrl: true },
          },
        },
      }),
    ]);

    const epItems: NotificationItem[] = (episodes || [])
      .filter((ep) => !ep.movie || ep.movie.status === 1)
      .map((ep) => {
        const movieSlug =
          ep.movie?.slug ||
          (ep.movie?.name ? slugify(ep.movie.name) : "") ||
          (ep.idMovie ? String(ep.idMovie) : "");
        const epSlug = ep.slug || slugify(ep.name || "") || String(ep.id);
        return {
          id: `ep-${ep.id}`,
          type: "episode",
          title: ep.name || `Tập ${ep.id}`,
          subtitle: ep.movie?.name ? `Tập mới · ${ep.movie.name}` : "Tập phim mới",
          href: movieSlug
            ? `/movie/${encodeURIComponent(movieSlug)}?ep=${encodeURIComponent(epSlug)}`
            : "/tap-phim",
          image: ep.banner || ep.movie?.imgUrl || null,
          movieId: ep.idMovie ? String(ep.idMovie) : null,
          createdAt: ep.createdAt
            ? new Date(ep.createdAt).toISOString()
            : new Date(0).toISOString(),
        };
      });

    const galItems: NotificationItem[] = (galleries || []).map((g) => {
      const slug = g.slug || slugify(g.name || "") || String(g.id);
      return {
        id: `gal-${g.id}`,
        type: "gallery",
        title: g.name || `Bộ Sưu Tập #${g.id}`,
        subtitle: "Bộ Sưu Tập Ảnh AI 4K mới",
        href: `/gallery/${encodeURIComponent(slug)}`,
        image: g.images?.[0]?.imgUrl || null,
        movieId: g.idMovie ? String(g.idMovie) : null,
        createdAt: g.createdAt
          ? new Date(g.createdAt).toISOString()
          : new Date(0).toISOString(),
      };
    });

    const items = [...epItems, ...galItems]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 10);

    return NextResponse.json(
      { items },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      },
    );
  } catch {
    return NextResponse.json({ items: [] });
  }
}
