import { db, schema } from "./index";
import { eq, and, or, ilike, inArray, count, isNull, desc, asc, notInArray, ne, sql, gte } from "drizzle-orm";
import { slugify } from "@/lib/utils";
import { cache } from "react";

// ─── Attach lightweight SQL episodeCount, galleryCount & total views (episodes + galleries) ─
async function attachMovieCounts<T extends { id: number }>(
  movies: T[],
): Promise<(T & { episodeCount: number; galleryCount: number; views: number; viewCount: number })[]> {
  if (!db || movies.length === 0) {
    return movies.map((m) => ({ ...m, episodeCount: 0, galleryCount: 0, views: 0, viewCount: 0 }));
  }

  const ids = movies.map((m) => m.id).filter((id): id is number => typeof id === "number");
  if (ids.length === 0) {
    return movies.map((m) => ({ ...m, episodeCount: 0, galleryCount: 0, views: 0, viewCount: 0 }));
  }

  try {
    const [epStats, galStats] = await Promise.all([
      db
        .select({
          idMovie: schema.episodes.idMovie,
          total: count(schema.episodes.id),
          totalViews: sql<number>`COALESCE(SUM(${schema.episodes.views}), 0)`,
        })
        .from(schema.episodes)
        .where(and(eq(schema.episodes.status, 1), inArray(schema.episodes.idMovie, ids)))
        .groupBy(schema.episodes.idMovie),
      db
        .select({
          idMovie: schema.aiGalleries.idMovie,
          total: count(schema.aiGalleries.id),
          totalViews: sql<number>`COALESCE(SUM(${schema.aiGalleries.views}), 0)`,
        })
        .from(schema.aiGalleries)
        .where(and(eq(schema.aiGalleries.status, 1), inArray(schema.aiGalleries.idMovie, ids)))
        .groupBy(schema.aiGalleries.idMovie),
    ]);

    const epCountMap = new Map<number, number>();
    const epViewsMap = new Map<number, number>();
    for (const row of epStats) {
      if (row.idMovie != null) {
        epCountMap.set(row.idMovie, Number(row.total) || 0);
        epViewsMap.set(row.idMovie, Number(row.totalViews) || 0);
      }
    }

    const galCountMap = new Map<number, number>();
    const galViewsMap = new Map<number, number>();
    for (const row of galStats) {
      if (row.idMovie != null) {
        galCountMap.set(row.idMovie, Number(row.total) || 0);
        galViewsMap.set(row.idMovie, Number(row.totalViews) || 0);
      }
    }

    return movies.map((m) => {
      const combinedViews = (epViewsMap.get(m.id) ?? 0) + (galViewsMap.get(m.id) ?? 0);
      return {
        ...m,
        episodeCount: epCountMap.get(m.id) ?? 0,
        galleryCount: galCountMap.get(m.id) ?? 0,
        views: combinedViews,
        viewCount: combinedViews,
      };
    });
  } catch (err) {
    console.error("Error in attachMovieCounts:", err);
    return movies.map((m) => ({ ...m, episodeCount: 0, galleryCount: 0, views: 0, viewCount: 0 }));
  }
}

// ─── Get All Movies ─────────────────────────────────────────────────────────
export const getAllMovies = cache(async (limit = 100) => {
  try {
    if (!db) return [];

    const result = await db.query.movies.findMany({
      where: (movies, { eq }) => eq(movies.status, 1),
      orderBy: (movies, { desc }) => [
        sql`CASE WHEN ${movies.displayOrder} > 0 THEN ${movies.displayOrder} ELSE 999999 END ASC`,
        desc(movies.id),
      ],
      limit,
      with: {
        author: true,
        movieCategories: { with: { category: true } },
        episodes: {
          limit: 1,
          orderBy: (ep, { asc }) => [asc(ep.id)],
        },
      },
    });

    const withCounts = await attachMovieCounts(result);
    return withCounts.map((m: any) => ({
      ...m,
      movieActors: [],
    }));
  } catch (err) {
    console.error("Error in getAllMovies:", err);
    return [];
  }
});

// ─── Get Hot Movies ──────────────────────────────────────────────────────────
export const getHotMovies = cache(async () => {
  try {
    if (!db) return [];

    const result = await db.query.movies.findMany({
      where: (movies, { eq }) => eq(movies.status, 1),
      orderBy: (movies, { desc }) => [
        sql`CASE WHEN ${movies.displayOrder} > 0 THEN ${movies.displayOrder} ELSE 999999 END ASC`,
        desc(movies.id),
      ],
      limit: 6,
      with: {
        author: true,
        movieCategories: { with: { category: true } },
        episodes: {
          limit: 1,
          orderBy: (ep, { asc }) => [asc(ep.id)],
        },
      },
    });

    return result;
  } catch (err) {
    console.error("Error in getHotMovies:", err);
    return [];
  }
});

// ─── Get All Movies Paginated (Real SQL LIMIT/OFFSET for /phim-hot) ─────────
export const getMoviesPaginated = cache(
  async (params: { page?: number; pageSize?: number } = {}) => {
    const pageSize = Math.min(48, Math.max(1, params.pageSize ?? 16));
    const requestedPage = Math.max(1, params.page ?? 1);

    try {
      if (!db) {
        return { items: [] as any[], totalItems: 0, totalPages: 1, page: 1, pageSize };
      }

      const [countRow] = await db
        .select({ total: count(schema.movies.id) })
        .from(schema.movies)
        .where(eq(schema.movies.status, 1));

      const totalItems = Number(countRow?.total ?? 0);
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      const safePage = Math.min(requestedPage, totalPages);
      const offset = (safePage - 1) * pageSize;

      const items =
        totalItems > 0
          ? await db.query.movies.findMany({
              where: (movies, { eq }) => eq(movies.status, 1),
              orderBy: (movies, { desc }) => [
                sql`CASE WHEN ${movies.displayOrder} > 0 THEN ${movies.displayOrder} ELSE 999999 END ASC`,
                desc(movies.id),
              ],
              limit: pageSize,
              offset,
              columns: {
                id: true,
                slug: true,
                name: true,
                imgUrl: true,
                displayOrder: true,
              },
              with: {
                movieCategories: {
                  with: {
                    category: { columns: { id: true, name: true, slug: true } },
                  },
                },
              },
            })
          : [];

      const itemsWithCounts = await attachMovieCounts(items);
      return { items: itemsWithCounts, totalItems, totalPages, page: safePage, pageSize };
    } catch (err) {
      console.error("Error in getMoviesPaginated:", err);
      return { items: [] as any[], totalItems: 0, totalPages: 1, page: 1, pageSize };
    }
  },
);

// ─── Search Movies Lean (SQL ILIKE for Header /?q= search) ──────────────────
export const searchMoviesLean = cache(async (query: string, limit = 24) => {
  const trimmed = query.trim();
  if (!trimmed || !db) return [];

  try {
    const pattern = `%${trimmed}%`;
    const slugPattern = `%${slugify(trimmed)}%`;
    const found = await db.query.movies.findMany({
      where: (movies, { and, eq, or, ilike }) =>
        and(
          eq(movies.status, 1),
          or(ilike(movies.name, pattern), ilike(movies.slug, slugPattern)),
        ),
      orderBy: (movies, { desc }) => [desc(movies.id)],
      limit,
      columns: {
        id: true,
        slug: true,
        name: true,
        imgUrl: true,
        displayOrder: true,
      },
    });
    return await attachMovieCounts(found);
  } catch (err) {
    console.error("Error in searchMoviesLean:", err);
    return [];
  }
});

// ─── Get Top Viewed Movies (Lean — exact limit for RankingsSidebar, ranked by episodes + galleries views) ─────────
export const getTopViewedMovies = cache(async (limit = 5) => {
  try {
    if (!db) return [];

    const activeMovies = await db.query.movies.findMany({
      where: (movies, { eq }) => eq(movies.status, 1),
      columns: {
        id: true,
        slug: true,
        name: true,
        imgUrl: true,
        displayOrder: true,
      },
    });

    const withStats = await attachMovieCounts(activeMovies);
    return withStats
      .sort((a, b) => {
        if (b.views !== a.views) return b.views - a.views;
        const orderA = (a.displayOrder ?? 0) > 0 ? a.displayOrder! : 999999;
        const orderB = (b.displayOrder ?? 0) > 0 ? b.displayOrder! : 999999;
        if (orderA !== orderB) return orderA - orderB;
        return b.id - a.id;
      })
      .slice(0, limit);
  } catch (err) {
    console.error("Error in getTopViewedMovies:", err);
    return [];
  }
});

// ─── Get Movies by Category Paginated (Real SQL LIMIT/OFFSET) ───────────────
export const getMoviesByCategoryPaginated = cache(
  async (params: {
    categoryIdentifier: string;
    page?: number;
    pageSize?: number;
  }) => {
    const pageSize = Math.min(48, Math.max(1, params.pageSize ?? 16));
    const requestedPage = Math.max(1, params.page ?? 1);

    try {
      if (!db) {
        return {
          items: [] as any[],
          totalItems: 0,
          totalPages: 1,
          page: 1,
          pageSize,
        };
      }

      const decoded = decodeURIComponent(params.categoryIdentifier).trim();
      const inputSlug = slugify(decoded);

      const cat = await db.query.categories.findFirst({
        where: (c, { eq, or, ilike }) =>
          or(eq(c.slug, inputSlug), ilike(c.name, decoded), eq(c.slug, decoded)),
        columns: { id: true },
      });

      if (!cat) {
        return {
          items: [] as any[],
          totalItems: 0,
          totalPages: 1,
          page: 1,
          pageSize,
        };
      }

      const movieCategoryLinks = await db
        .select({ idMovie: schema.movieCategory.idMovie })
        .from(schema.movieCategory)
        .where(eq(schema.movieCategory.idCategory, cat.id));

      const movieIds = movieCategoryLinks
        .map((mc) => mc.idMovie)
        .filter((id): id is number => typeof id === "number");

      if (movieIds.length === 0) {
        return {
          items: [] as any[],
          totalItems: 0,
          totalPages: 1,
          page: 1,
          pageSize,
        };
      }

      const [countRow] = await db
        .select({ total: count(schema.movies.id) })
        .from(schema.movies)
        .where(
          and(
            eq(schema.movies.status, 1),
            inArray(schema.movies.id, movieIds),
          ),
        );

      const totalItems = Number(countRow?.total ?? 0);
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      const safePage = Math.min(requestedPage, totalPages);
      const offset = (safePage - 1) * pageSize;

      const items =
        totalItems > 0
          ? await db.query.movies.findMany({
              where: (movies, { and, eq, inArray }) =>
                and(eq(movies.status, 1), inArray(movies.id, movieIds)),
              orderBy: (movies, { desc }) => [desc(movies.id)],
              limit: pageSize,
              offset,
              columns: {
                id: true,
                slug: true,
                name: true,
                imgUrl: true,
                displayOrder: true,
              },
              with: {
                movieCategories: {
                  with: {
                    category: { columns: { id: true, name: true, slug: true } },
                  },
                },
              },
            })
          : [];

      const itemsWithCounts = await attachMovieCounts(items);
      return {
        items: itemsWithCounts,
        totalItems,
        totalPages,
        page: safePage,
        pageSize,
      };
    } catch (err) {
      console.error("Error in getMoviesByCategoryPaginated:", err);
      return {
        items: [] as any[],
        totalItems: 0,
        totalPages: 1,
        page: 1,
        pageSize,
      };
    }
  },
);

// ─── Get Latest Episodes for specific Movie IDs (Lean, strict LIMIT for Category freshness) ─
export const getLatestEpisodesByMovieIds = cache(
  async (movieIds: number[], limit = 8) => {
    const cleanIds = movieIds.filter((id) => typeof id === "number" && id > 0);
    if (!db || cleanIds.length === 0) return [];

    try {
      const safeLimit = Math.min(24, Math.max(1, limit));
      return await db.query.episodes.findMany({
        where: (ep, { and, eq, inArray }) =>
          and(eq(ep.status, 1), inArray(ep.idMovie, cleanIds)),
        orderBy: (ep, { desc }) => [desc(ep.id)],
        limit: safeLimit,
        columns: {
          id: true,
          name: true,
          slug: true,
          banner: true,
          views: true,
          duration: true,
          createdAt: true,
          idMovie: true,
        },
        with: {
          movie: {
            columns: {
              id: true,
              name: true,
              slug: true,
              imgUrl: true,
            },
          },
          plan: {
            columns: {
              name: true,
              level: true,
            },
          },
        },
      });
    } catch (err) {
      console.error("Error in getLatestEpisodesByMovieIds:", err);
      return [];
    }
  },
);

// ─── Get Movies by Category slug or name ────────────────────────────────────
export const getMoviesByCategory = cache(async (categoryIdentifier: string) => {
  try {
    if (!db) return [];

    const decoded = decodeURIComponent(categoryIdentifier).trim();
    const inputSlug = slugify(decoded);

    // Find category ID first
    const cat = await db.query.categories.findFirst({
      where: (c, { eq, or, ilike }) =>
        or(eq(c.slug, inputSlug), ilike(c.name, decoded), eq(c.slug, decoded)),
      columns: { id: true },
    });

    if (!cat) return [];

    // Query movies associated with this category
    const movieCategoryLinks = await db
      .select({ idMovie: schema.movieCategory.idMovie })
      .from(schema.movieCategory)
      .where(eq(schema.movieCategory.idCategory, cat.id));

    const movieIds = movieCategoryLinks
      .map((mc) => mc.idMovie)
      .filter((id): id is number => typeof id === "number");
    if (movieIds.length === 0) return [];

    const result = await db.query.movies.findMany({
      where: (movies, { and, eq, inArray }) =>
        and(eq(movies.status, 1), inArray(movies.id, movieIds)),
      orderBy: (movies, { desc }) => [desc(movies.id)],
      with: {
        movieCategories: {
          with: { category: true },
        },
        episodes: { limit: 1, orderBy: (ep, { asc }) => [asc(ep.id)] },
      },
    });

    return result;
  } catch (err) {
    console.error("Error in getMoviesByCategory:", err);
    return [];
  }
});

// ─── Get Single Movie by ID or Slug ─────────────────────────────────────────
export const getMovieById = cache(async (id: string) => {
  try {
    if (!db) return null;

    const trimmedId = id ? decodeURIComponent(id).trim() : "";
    if (!trimmedId) return null;

    const isNumeric = /^\d+$/.test(trimmedId);
    const numericId = isNumeric ? parseInt(trimmedId, 10) : -1;
    const targetSlug = slugify(trimmedId);

    const result = await db.query.movies.findFirst({
      where: (movies, { eq, or, ilike }) => {
        if (isNumeric) {
          return or(eq(movies.id, numericId), eq(movies.slug, trimmedId), eq(movies.slug, targetSlug), ilike(movies.name, `%${trimmedId}%`));
        }
        return or(eq(movies.slug, trimmedId), eq(movies.slug, targetSlug), ilike(movies.name, `%${trimmedId}%`));
      },
      with: {
        author: true,
        movieCategories: { with: { category: true } },
        episodes: {
          orderBy: (ep, { asc }) => [asc(ep.id)],
          with: {
            episodesActors: { with: { actor: true } },
            episodesCharacters: { with: { character: true } },
            plan: true,
          },
        },
        aiGalleries: {
          where: (g, { eq }) => eq(g.status, 1),
          orderBy: (g, { desc }) => [desc(g.id)],
          limit: 12,
          with: {
            galleryCharacters: {
              with: { character: { columns: { id: true, name: true, slug: true } } },
            },
            images: {
              orderBy: (img, { asc }) => [asc(img.id)],
              columns: { id: true, imgUrl: true },
            },
            plan: true,
          },
        },
      },
    });

    if (!result) return null;

    const uniqueActors = new Map<number, any>();
    const uniqueCharacters = new Map<number, any>();
    result.episodes?.forEach((ep: any) => {
      ep.episodesActors?.forEach((ea: any) => {
        if (ea.actor) uniqueActors.set(ea.actor.id, ea.actor);
      });
      ep.episodesCharacters?.forEach((ec: any) => {
        if (ec.character) uniqueCharacters.set(ec.character.id, ec.character);
      });
    });

    return {
      ...result,
      aiGalleries: (result.aiGalleries || []).map((g: any) => ({
        ...g,
        imageCount: g.images?.length || 0,
        slug: g.slug || slugify(g.name) || g.id.toString(),
      })),
      movieActors: Array.from(uniqueActors.values()).map((actor) => ({ actor })),
      movieCharacters: Array.from(uniqueCharacters.values()).map((character) => ({ character })),
    };
  } catch (err) {
    console.error("Error in getMovieById:", err);
    return null;
  }
});

// ─── Get Top Ranked Movies ───────────────────────────────────────────────────
export const getTopMovies = cache(async (limit = 6) => {
  try {
    if (!db) return [];

    const result = await db.query.movies.findMany({
      where: (movies, { eq }) => eq(movies.status, 1),
      orderBy: (movies, { desc }) => [
        sql`CASE WHEN ${movies.displayOrder} > 0 THEN ${movies.displayOrder} ELSE 999999 END ASC`,
        desc(movies.id),
      ],
      limit,
      columns: { id: true, name: true, slug: true, imgUrl: true, createdAt: true, displayOrder: true },
    });

    return result;
  } catch (err) {
    console.error("Error in getTopMovies:", err);
    return [];
  }
});

// ─── Get All Categories ──────────────────────────────────────────────────────
export const getAllCategories = cache(async () => {
  try {
    if (!db) return [];

    return await db.query.categories.findMany({
      where: (cats, { eq }) => eq(cats.status, 1),
    });
  } catch (err) {
    console.error("Error in getAllCategories:", err);
    return [];
  }
});

// ─── Get All Plans (Subscription tiers) ─────────────────────────────────────
export const getAllPlans = cache(async () => {
  try {
    if (!db) return [];

    return await db.query.plans.findMany({
      where: (plans, { eq }) => eq(plans.status, 1),
      orderBy: (plans, { asc }) => [asc(plans.level)],
      with: {
        features: true,
        packages: {
          orderBy: (p, { asc }) => [asc(p.time)],
        },
      },
    });
  } catch (err) {
    console.error("Error in getAllPlans:", err);
    return [];
  }
});

// ─── Get Latest Episodes ─────────────────────────────────────────────────────
export async function getLatestEpisodes(limit = 12) {
  try {
    if (!db) return [];

    const result = await db.query.episodes.findMany({
      where: (ep, { eq }) => eq(ep.status, 1),
      orderBy: (ep, { desc }) => [desc(ep.id)],
      limit,
      with: {
        movie: {
          with: {
            movieCategories: { with: { category: true } },
          },
        },
        plan: true,
      },
    });

    return result;
  } catch (err) {
    console.error("Error in getLatestEpisodes:", err);
    return [];
  }
}

// ─── Get Most Viewed Episodes ─────────────────────────────────────────────────
export async function getMostViewedEpisodes(limit = 12) {
  try {
    if (!db) return [];

    const result = await db.query.episodes.findMany({
      where: (ep, { eq, gt, and }) => and(eq(ep.status, 1), gt(ep.views, 0)),
      orderBy: (ep, { desc }) => [desc(ep.views)],
      limit,
      with: {
        movie: {
          with: {
            movieCategories: { with: { category: true } },
          },
        },
        plan: true,
      },
    });

    return result;
  } catch (err) {
    console.error("Error in getMostViewedEpisodes:", err);
    return [];
  }
}

// ─── Get Episodes Paginated ──────────────────────────────────────────────────
export async function getEpisodesPaginated(params: {
  page?: number;
  limit?: number;
  sortBy?: "newest" | "views";
  movieId?: string;
  search?: string;
}) {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(48, Math.max(1, Number(params.limit) || 12));
  const sortBy = params.sortBy || "newest";
  const movieId = params.movieId || "all";
  const search = (params.search || "").trim();

  try {
    if (!db) return { episodes: [], totalCount: 0, movies: [] };

    const offset = (page - 1) * limit;
    const conditions = [eq(schema.episodes.status, 1)];

    if (movieId !== "all") {
      const isMovieNum = /^\d+$/.test(movieId);
      if (isMovieNum) {
        conditions.push(eq(schema.episodes.idMovie, parseInt(movieId, 10)));
      } else {
        const movieSub = db
          .select({ id: schema.movies.id })
          .from(schema.movies)
          .where(or(eq(schema.movies.slug, movieId), eq(schema.movies.slug, slugify(movieId))));
        conditions.push(inArray(schema.episodes.idMovie, movieSub));
      }
    }

    if (search) {
      const movieSub = db
        .select({ id: schema.movies.id })
        .from(schema.movies)
        .where(ilike(schema.movies.name, `%${search}%`));

      const searchOr = or(
        ilike(schema.episodes.name, `%${search}%`),
        inArray(schema.episodes.idMovie, movieSub)
      );
      if (searchOr) {
        conditions.push(searchOr);
      }
    }

    const whereClause = and(...conditions);
    const orderByClause: any = sortBy === "views"
      ? (ep: any, { desc }: any) => [desc(ep.views), desc(ep.id)]
      : (ep: any, { desc }: any) => [desc(ep.id)];

    const [items, countResult, filterMovies] = await Promise.all([
      db.query.episodes.findMany({
        where: whereClause,
        orderBy: orderByClause,
        limit,
        offset,
        with: {
          movie: {
            with: {
              movieCategories: { with: { category: true } },
            },
          },
          plan: true,
          episodesCharacters: {
            with: { character: true },
          },
        },
      }),
      whereClause
        ? db.select({ count: count() }).from(schema.episodes).where(whereClause)
        : db.select({ count: count() }).from(schema.episodes),
      db.query.movies.findMany({
        columns: { id: true, name: true, slug: true },
        where: (m, { eq }) => eq(m.status, 1),
        orderBy: (m, { asc }) => [asc(m.name)],
      }),
    ]);

    return {
      episodes: items || [],
      totalCount: Number(countResult[0]?.count || 0),
      movies: filterMovies || [],
    };
  } catch (err) {
    console.error("Error in getEpisodesPaginated:", err);
    return { episodes: [], totalCount: 0, movies: [] };
  }
}

// ─── Get Recommended Episodes (Same Movie or Latest) ───────────────────────
export async function getRecommendedEpisodes(currentEpisodeId: number, currentMovieId: number, limit = 8) {
  try {
    if (!db) return [];

    // 1. Fetch other episodes of the same movie first
    const sameMovieEps = await db.query.episodes.findMany({
      where: (ep, { eq, and, ne }) =>
        and(eq(ep.status, 1), eq(ep.idMovie, currentMovieId), ne(ep.id, currentEpisodeId)),
      orderBy: (ep, { asc }) => [asc(ep.id)],
      limit,
      with: {
        movie: {
          with: {
            movieCategories: { with: { category: true } },
          },
        },
        plan: true,
      },
    });

    if (sameMovieEps.length >= limit) {
      return sameMovieEps.slice(0, limit);
    }

    const remainingSlots = limit - sameMovieEps.length;
    const excludeIds = [currentEpisodeId, ...sameMovieEps.map((e: any) => e.id)];

    // 2. Fetch latest episodes to fill remaining slots
    const fallbackEps = await db.query.episodes.findMany({
      where: (ep, { eq, and, notInArray }) =>
        and(eq(ep.status, 1), notInArray(ep.id, excludeIds)),
      limit: remainingSlots,
      orderBy: (ep, { desc }) => [desc(ep.id)],
      with: {
        movie: {
          with: {
            movieCategories: { with: { category: true } },
          },
        },
        plan: true,
      },
    });

    return [...sameMovieEps, ...fallbackEps];
  } catch (err) {
    console.error("Error in getRecommendedEpisodes:", err);
    return [];
  }
}

// ─── Get AI Galleries ────────────────────────────────────────────────────────
export const getLatestGalleries = cache(async (limit = 24) => {
  try {
    if (!db) return [];

    const items = await db.query.aiGalleries.findMany({
      where: (g, { eq }) => eq(g.status, 1),
      orderBy: (g, { desc }) => [desc(g.id)],
      limit,
      with: {
        movie: { columns: { id: true, name: true, slug: true } },
        plan: { columns: { id: true, name: true, level: true } },
        galleryCharacters: {
          with: { character: { columns: { id: true, name: true } } },
        },
        images: {
          limit: 1,
          columns: { id: true, imgUrl: true },
        },
      },
    });

    const galleryIds = (items || []).map((g: any) => g.id);
    let countMap = new Map<number, number>();
    if (galleryIds.length > 0) {
      const counts = await db
        .select({
          idGallery: schema.aiImages.idGallery,
          count: count(schema.aiImages.id),
        })
        .from(schema.aiImages)
        .where(inArray(schema.aiImages.idGallery, galleryIds))
        .groupBy(schema.aiImages.idGallery);
      countMap = new Map(counts.map((c) => [c.idGallery as number, Number(c.count)]));
    }

    return (items || []).map((g: any) => ({
      ...g,
      imageCount: countMap.get(g.id) || g.images?.length || 0,
    }));
  } catch (err) {
    console.error("Error in getLatestGalleries:", err);
    return [];
  }
});

// ─── Get Top Viewed AI Galleries (Exact limit for Homepage) ─────────────────
export const getTopViewedGalleries = cache(async (limit = 6) => {
  try {
    if (!db) return [];

    const items = await db.query.aiGalleries.findMany({
      where: (g, { eq }) => eq(g.status, 1),
      orderBy: (g, { desc }) => [desc(g.views), desc(g.id)],
      limit,
      with: {
        movie: { columns: { id: true, name: true, slug: true } },
        plan: { columns: { id: true, name: true, level: true } },
        galleryCharacters: {
          with: { character: { columns: { id: true, name: true } } },
        },
        images: {
          limit: 1,
          columns: { id: true, imgUrl: true },
        },
      },
    });

    const galleryIds = (items || []).map((g: any) => g.id);
    const countMap = new Map<number, number>();
    if (galleryIds.length > 0) {
      const counts = await db
        .select({
          idGallery: schema.aiImages.idGallery,
          count: count(schema.aiImages.id),
        })
        .from(schema.aiImages)
        .where(inArray(schema.aiImages.idGallery, galleryIds))
        .groupBy(schema.aiImages.idGallery);

      counts.forEach((c: any) => {
        if (c.idGallery !== null) {
          countMap.set(c.idGallery, Number(c.count));
        }
      });
    }

    return (items || []).map((g: any) => ({
      ...g,
      imageCount: countMap.get(g.id) || 0,
      slug: g.slug || slugify(g.name) || g.id.toString(),
    }));
  } catch (err) {
    console.error("Error in getTopViewedGalleries:", err);
    return [];
  }
});

// ─── Get AI Galleries Paginated (Public Client View) ─────────────────────────
export async function getGalleriesPublicPaginated(params: {
  page?: number;
  limit?: number;
  plan?: string;
  movieId?: string;
  characterId?: string;
  sortBy?: string;
}) {
  const page = params.page || 1;
  const limit = params.limit || 12;
  const plan = params.plan || "all";
  const movieId = params.movieId || "all";
  const characterId = params.characterId || "all";
  const sortBy = params.sortBy || "newest";

  try {
    if (!db) return { galleries: [], totalCount: 0 };

    const offset = (page - 1) * limit;

    // Build where clause
    const conditions = [eq(schema.aiGalleries.status, 1)];

    if (plan !== "all") {
      if (plan === "free") {
        conditions.push(isNull(schema.aiGalleries.idPlan));
      } else {
        const planSub = db
          .select({ id: schema.plans.id })
          .from(schema.plans)
          .where(ilike(schema.plans.name, `%${plan}%`));
        conditions.push(inArray(schema.aiGalleries.idPlan, planSub));
      }
    }

    if (movieId !== "all") {
      const isMovieNum = /^\d+$/.test(movieId);
      if (isMovieNum) {
        conditions.push(eq(schema.aiGalleries.idMovie, parseInt(movieId, 10)));
      } else {
        const movieSub = db
          .select({ id: schema.movies.id })
          .from(schema.movies)
          .where(or(eq(schema.movies.slug, movieId), eq(schema.movies.slug, slugify(movieId))));
        conditions.push(inArray(schema.aiGalleries.idMovie, movieSub));
      }
    }

    if (characterId !== "all") {
      const isCharNum = /^\d+$/.test(characterId);
      if (isCharNum) {
        const charSub = db
          .select({ idGallery: schema.galleryCharacter.idGallery })
          .from(schema.galleryCharacter)
          .where(eq(schema.galleryCharacter.idCharacter, parseInt(characterId, 10)));
        conditions.push(inArray(schema.aiGalleries.id, charSub));
      } else {
        const charSub = db
          .select({ idGallery: schema.galleryCharacter.idGallery })
          .from(schema.galleryCharacter)
          .innerJoin(schema.characters, eq(schema.characters.id, schema.galleryCharacter.idCharacter))
          .where(
            or(
              eq(schema.characters.slug, characterId),
              eq(schema.characters.slug, slugify(characterId)),
              ilike(schema.characters.name, `%${characterId.replace(/[-_]+/g, " ")}%`)
            )
          );
        conditions.push(inArray(schema.aiGalleries.id, charSub));
      }
    }

    const whereClause = and(...conditions);

    // Sorting
    let orderByClause: any = (g: any, { desc }: any) => [desc(g.id)];
    if (sortBy === "views") {
      orderByClause = (g: any, { desc }: any) => [desc(g.views)];
    }

    const [items, countResult] = await Promise.all([
      db.query.aiGalleries.findMany({
        where: whereClause,
        orderBy: orderByClause,
        limit,
        offset,
        with: {
          movie: { columns: { id: true, name: true, slug: true } },
          plan: { columns: { id: true, name: true, level: true } },
          galleryCharacters: {
            with: { character: { columns: { id: true, name: true } } },
          },
          images: {
            limit: 1,
            columns: { id: true, imgUrl: true },
          },
        },
      }),
      db
        .select({ count: count() })
        .from(schema.aiGalleries)
        .where(whereClause),
    ]);

    const totalCount = Number(countResult[0]?.count || 0);

    const galleryIds = (items || []).map((g: any) => g.id);
    let countMap = new Map<number, number>();
    if (galleryIds.length > 0) {
      const counts = await db
        .select({
          idGallery: schema.aiImages.idGallery,
          count: count(schema.aiImages.id),
        })
        .from(schema.aiImages)
        .where(inArray(schema.aiImages.idGallery, galleryIds))
        .groupBy(schema.aiImages.idGallery);
      countMap = new Map(counts.map((c) => [c.idGallery as number, Number(c.count)]));
    }

    const formattedGalleries = (items || []).map((g: any) => ({
      ...g,
      imageCount: countMap.get(g.id) || g.images?.length || 0,
    }));

    return {
      galleries: formattedGalleries,
      totalCount,
    };
  } catch (err) {
    console.error("Error in getGalleriesPublicPaginated query:", err);
    return { galleries: [], totalCount: 0 };
  }
}

// ─── Get AI Gallery Details by Slug or ID ─────────────────────────────────────
export const getGalleryBySlug = cache(async (slugOrId: string) => {
  try {
    if (!db) return null;

    let trimmed = slugOrId ? slugOrId.trim() : "";
    if (!trimmed) return null;

    try {
      trimmed = decodeURIComponent(trimmed).trim();
    } catch {}

    const isNumeric = /^\d+$/.test(trimmed);
    const numericId = isNumeric ? parseInt(trimmed, 10) : -1;
    const targetSlug = slugify(trimmed);

    // 1. Fetch gallery with all images
    const gallery: any = await db.query.aiGalleries.findFirst({
      where: (g, { eq, or }) => {
        const conditions = [
          eq(g.slug, trimmed),
          ...(targetSlug ? [eq(g.slug, targetSlug)] : []),
        ];
        if (isNumeric) {
          conditions.unshift(eq(g.id, numericId));
        }
        return or(...conditions);
      },
      with: {
        movie: {
          columns: { id: true, name: true, slug: true, imgUrl: true },
        },
        plan: {
          columns: { id: true, name: true, level: true },
        },
        galleryCharacters: {
          with: {
            character: {
              columns: { id: true, name: true, nameEn: true, nameZh: true, slug: true, imgUrl: true },
            },
          },
        },
        images: {
          orderBy: (img, { asc }) => [asc(img.id)],
          columns: { id: true, imgUrl: true },
        },
      },
    });

    if (!gallery) return null;

    // 2. Fetch related galleries (same movie or popular)
    const relatedConditions = [
      eq(schema.aiGalleries.status, 1),
      ne(schema.aiGalleries.id, gallery.id),
    ];
    if (gallery.idMovie) {
      relatedConditions.push(eq(schema.aiGalleries.idMovie, gallery.idMovie));
    }

    let related = await db.query.aiGalleries.findMany({
      where: and(...relatedConditions),
      orderBy: (g, { desc }) => [desc(g.views), desc(g.id)],
      limit: 6,
      with: {
        movie: { columns: { id: true, name: true, slug: true } },
        plan: { columns: { id: true, name: true, level: true } },
        galleryCharacters: {
          with: { character: { columns: { id: true, name: true } } },
        },
        images: {
          limit: 1,
          columns: { id: true, imgUrl: true },
        },
      },
    });

    // If fewer than 6, fallback to popular galleries
    if (related.length < 6) {
      const existingIds = [gallery.id, ...related.map((r) => r.id)];
      const more = await db.query.aiGalleries.findMany({
        where: and(
          eq(schema.aiGalleries.status, 1),
          notInArray(schema.aiGalleries.id, existingIds)
        ),
        orderBy: (g, { desc }) => [desc(g.views), desc(g.id)],
        limit: 6 - related.length,
        with: {
          movie: { columns: { id: true, name: true, slug: true } },
          plan: { columns: { id: true, name: true, level: true } },
          galleryCharacters: {
            with: { character: { columns: { id: true, name: true } } },
          },
          images: {
            limit: 1,
            columns: { id: true, imgUrl: true },
          },
        },
      });
      related = [...related, ...more];
    }

    // Attach imageCount to related galleries
    const relatedIds = related.map((r) => r.id);
    let relatedCountMap = new Map<number, number>();
    if (relatedIds.length > 0) {
      const counts = await db
        .select({
          idGallery: schema.aiImages.idGallery,
          count: count(schema.aiImages.id),
        })
        .from(schema.aiImages)
        .where(inArray(schema.aiImages.idGallery, relatedIds))
        .groupBy(schema.aiImages.idGallery);
      relatedCountMap = new Map(counts.map((c) => [c.idGallery as number, Number(c.count)]));
    }

    const formattedRelated = related.map((r) => ({
      ...r,
      imageCount: relatedCountMap.get(r.id) || r.images?.length || 0,
    }));

    return {
      gallery: {
        ...gallery,
        imageCount: gallery.images?.length || 0,
      },
      relatedGalleries: formattedRelated,
    };
  } catch (err) {
    console.error("Error in getGalleryBySlug:", err);
    return null;
  }
});

// ─── Get All Galleries for Static Params Prerendering ────────────────────────
export async function getAllGalleriesForStaticParams() {
  try {
    if (!db) return [];
    return await db.query.aiGalleries.findMany({
      where: (g, { eq }) => eq(g.status, 1),
      columns: { id: true, slug: true },
      limit: 100,
    });
  } catch {
    return [];
  }
}

// ─── Get Gallery Filter Options (Active Movies & Characters) ──────────────────
export const getGalleryFilterOptions = cache(async () => {
  try {
    if (!db) return { movies: [], characters: [] };

    const moviesList = await db
      .selectDistinct({
        id: schema.movies.id,
        name: schema.movies.name,
      })
      .from(schema.aiGalleries)
      .innerJoin(schema.movies, eq(schema.aiGalleries.idMovie, schema.movies.id))
      .where(eq(schema.aiGalleries.status, 1));

    const charactersList = await db
      .selectDistinct({
        id: schema.characters.id,
        name: schema.characters.name,
      })
      .from(schema.galleryCharacter)
      .innerJoin(schema.characters, eq(schema.galleryCharacter.idCharacter, schema.characters.id))
      .innerJoin(schema.aiGalleries, eq(schema.galleryCharacter.idGallery, schema.aiGalleries.id))
      .where(eq(schema.aiGalleries.status, 1));

    return {
      movies: (moviesList || []).sort((a, b) => ((a?.name || "") < (b?.name || "") ? -1 : (a?.name || "") > (b?.name || "") ? 1 : 0)),
      characters: (charactersList || []).sort((a, b) => ((a?.name || "") < (b?.name || "") ? -1 : (a?.name || "") > (b?.name || "") ? 1 : 0)),
    };
  } catch (err) {
    console.error("Error in getGalleryFilterOptions:", err);
    return { movies: [], characters: [] };
  }
});

// ─── Get All Characters ───────────────────────────────────────────────────────
// ─── Get Characters Paginated (SQL LIMIT/OFFSET + optional search) ──────────
export const getCharactersPaginated = cache(
  async (params: { page?: number; pageSize?: number; q?: string } = {}) => {
    const pageSize = Math.min(48, Math.max(1, params.pageSize ?? 24));
    const requestedPage = Math.max(1, params.page ?? 1);
    const search = (params.q || "").trim();

    try {
      if (!db) {
        return { items: [] as any[], totalItems: 0, totalPages: 1, page: 1, pageSize };
      }

      const conditions = [eq(schema.characters.status, 1)];
      if (search) {
        const pattern = `%${search}%`;
        conditions.push(
          or(
            ilike(schema.characters.name, pattern),
            ilike(schema.characters.nameEn, pattern),
            ilike(schema.characters.nameZh, pattern),
          )!,
        );
      }

      const whereClause = and(...conditions);

      const [countRow] = await db
        .select({ total: count(schema.characters.id) })
        .from(schema.characters)
        .where(whereClause);

      const totalItems = Number(countRow?.total ?? 0);
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      const safePage = Math.min(requestedPage, totalPages);
      const offset = (safePage - 1) * pageSize;

      const items =
        totalItems > 0
          ? await db.query.characters.findMany({
              where: whereClause,
              columns: {
                id: true,
                name: true,
                slug: true,
                nameEn: true,
                nameZh: true,
                imgUrl: true,
              },
              with: {
                movie: {
                  columns: { id: true, name: true },
                },
              },
              orderBy: [desc(schema.characters.id)],
              limit: pageSize,
              offset,
            })
          : [];

      return { items, totalItems, totalPages, page: safePage, pageSize };
    } catch (err) {
      console.error("Error in getCharactersPaginated:", err);
      return { items: [] as any[], totalItems: 0, totalPages: 1, page: 1, pageSize };
    }
  },
);

// ─── Get Actors Paginated (SQL LIMIT/OFFSET + optional search) ──────────────
export const getActorsPaginated = cache(
  async (params: { page?: number; pageSize?: number; q?: string } = {}) => {
    const pageSize = Math.min(48, Math.max(1, params.pageSize ?? 24));
    const requestedPage = Math.max(1, params.page ?? 1);
    const search = (params.q || "").trim();

    try {
      if (!db) {
        return { items: [] as any[], totalItems: 0, totalPages: 1, page: 1, pageSize };
      }

      const conditions = [eq(schema.actors.status, 1)];
      if (search) {
        conditions.push(ilike(schema.actors.name, `%${search}%`));
      }
      const whereClause = and(...conditions);

      const [countRow] = await db
        .select({ total: count(schema.actors.id) })
        .from(schema.actors)
        .where(whereClause);

      const totalItems = Number(countRow?.total ?? 0);
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      const safePage = Math.min(requestedPage, totalPages);
      const offset = (safePage - 1) * pageSize;

      const items =
        totalItems > 0
          ? await db
              .select({
                id: schema.actors.id,
                name: schema.actors.name,
                imgUrl: schema.actors.imgUrl,
              })
              .from(schema.actors)
              .where(whereClause)
              .orderBy(desc(schema.actors.id))
              .limit(pageSize)
              .offset(offset)
          : [];

      return { items, totalItems, totalPages, page: safePage, pageSize };
    } catch (err) {
      console.error("Error in getActorsPaginated:", err);
      return { items: [] as any[], totalItems: 0, totalPages: 1, page: 1, pageSize };
    }
  },
);

// ─── Get Authors Paginated (SQL LIMIT/OFFSET, lean movies without episodes) ─
export const getAuthorsPaginated = cache(
  async (params: { page?: number; pageSize?: number; q?: string } = {}) => {
    const pageSize = Math.min(36, Math.max(1, params.pageSize ?? 18));
    const requestedPage = Math.max(1, params.page ?? 1);
    const search = (params.q || "").trim();

    try {
      if (!db) {
        return { items: [] as any[], totalItems: 0, totalPages: 1, page: 1, pageSize };
      }

      const conditions = [eq(schema.authors.status, 1)];
      if (search) {
        conditions.push(ilike(schema.authors.name, `%${search}%`));
      }
      const whereClause = and(...conditions);

      const [countRow] = await db
        .select({ total: count(schema.authors.id) })
        .from(schema.authors)
        .where(whereClause);

      const totalItems = Number(countRow?.total ?? 0);
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      const safePage = Math.min(requestedPage, totalPages);
      const offset = (safePage - 1) * pageSize;

      const items =
        totalItems > 0
          ? await db.query.authors.findMany({
              where: whereClause,
              orderBy: (a, { asc }) => [asc(a.name)],
              limit: pageSize,
              offset,
              columns: {
                id: true,
                name: true,
                slug: true,
                description: true,
              },
              with: {
                movies: {
                  where: eq(schema.movies.status, 1),
                  columns: { id: true, name: true, slug: true, imgUrl: true },
                },
              },
            })
          : [];

      return { items, totalItems, totalPages, page: safePage, pageSize };
    } catch (err) {
      console.error("Error in getAuthorsPaginated:", err);
      return { items: [] as any[], totalItems: 0, totalPages: 1, page: 1, pageSize };
    }
  },
);

export const getAllCharacters = cache(async () => {
  try {
    if (!db) return [];
    return await db.query.characters.findMany({
      where: eq(schema.characters.status, 1),
      with: {
        movie: {
          columns: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [desc(schema.characters.id)],
    });
  } catch (err) {
    console.error("Error in getAllCharacters:", err);
    return [];
  }
});

// ─── Get All Actors ───────────────────────────────────────────────────────────
export const getAllActors = cache(async () => {
  try {
    if (!db) return [];
    return await db
      .select({
        id: schema.actors.id,
        name: schema.actors.name,
        imgUrl: schema.actors.imgUrl,
      })
      .from(schema.actors)
      .where(eq(schema.actors.status, 1))
      .orderBy(desc(schema.actors.id));
  } catch (err) {
    console.error("Error in getAllActors:", err);
    return [];
  }
});

// ─── Get All Authors ──────────────────────────────────────────────────────────
export const getAllAuthors = cache(async () => {
  try {
    if (!db) return [];
    return await db.query.authors.findMany({
      where: eq(schema.authors.status, 1),
      orderBy: (a, { asc }) => [asc(a.name)],
      with: {
        movies: {
          where: eq(schema.movies.status, 1),
          columns: { id: true, name: true, slug: true, imgUrl: true, createdAt: true },
          with: {
            movieCategories: { with: { category: true } },
            episodes: {
              columns: { id: true, name: true, views: true }
            }
          }
        }
      }
    });
  } catch (err) {
    console.error("Error in getAllAuthors:", err);
    return [];
  }
});

// ─── Get Author Details with Authored Movies ───────────────────────────────────
export const getAuthorDetails = cache(async (slugOrId: string) => {
  try {
    if (!db) return null;
    let trimmed = slugOrId ? slugOrId.trim() : "";
    if (!trimmed) return null;
    try {
      trimmed = decodeURIComponent(trimmed).trim();
    } catch {}

    const isNumeric = /^\d+$/.test(trimmed);
    const numericId = isNumeric ? parseInt(trimmed, 10) : -1;
    const targetSlug = slugify(trimmed);
    const trimmedWithSpaces = trimmed.replace(/[-_]+/g, " ").trim();

    const author = await db.query.authors.findFirst({
      where: (authors, { eq, or, ilike }) => {
        const conditions = [
          eq(authors.slug, trimmed),
          ...(targetSlug ? [eq(authors.slug, targetSlug)] : []),
          ilike(authors.name, trimmed),
          ilike(authors.name, trimmedWithSpaces),
        ];
        if (isNumeric) {
          conditions.unshift(eq(authors.id, numericId));
        }
        return or(...conditions);
      },
      with: {
        movies: {
          where: eq(schema.movies.status, 1),
          orderBy: (m, { desc }) => [desc(m.id)],
          with: {
            movieCategories: { with: { category: true } },
            episodes: {
              columns: { id: true, name: true, views: true }
            }
          }
        }
      }
    });

    if (!author) return null;

    // Fetch other authors for recommendation
    const otherAuthors = await db.query.authors.findMany({
      where: (authors, { and, eq, ne }) => and(eq(authors.status, 1), ne(authors.id, author.id)),
      limit: 6,
      with: {
        movies: {
          where: eq(schema.movies.status, 1),
          columns: { id: true, name: true }
        }
      }
    });

    return {
      author,
      movies: author.movies || [],
      otherAuthors: otherAuthors || []
    };
  } catch (err) {
    console.error("Error in getAuthorDetails:", err);
    return null;
  }
});

// ─── Get Character Details with Episodes and Galleries ────────────────────────
export const getCharacterDetails = cache(async (slugOrId: string) => {
  try {
    if (!db) return null;

    let trimmed = slugOrId ? slugOrId.trim() : "";
    if (!trimmed) return null;

    try {
      trimmed = decodeURIComponent(trimmed).trim();
    } catch {
      // keep original trimmed if malformed URI
    }

    const isNumeric = /^\d+$/.test(trimmed);
    const numericId = isNumeric ? parseInt(trimmed, 10) : -1;
    const targetSlug = slugify(trimmed);
    const trimmedWithSpaces = trimmed.replace(/[-_]+/g, " ").trim();

    // 1. Fetch character with parent movie
    // Match across slug, Vietnamese name, English name (or slugified English name), and Chinese name
    let character = await db.query.characters.findFirst({
      where: (chars, { eq, or, ilike }) => {
        const conditions = [
          eq(chars.slug, trimmed),
          ...(targetSlug ? [eq(chars.slug, targetSlug)] : []),
          ilike(chars.name, trimmed),
          ilike(chars.name, trimmedWithSpaces),
          ilike(chars.nameEn, trimmed),
          ilike(chars.nameEn, trimmedWithSpaces),
          eq(chars.nameZh, trimmed),
          ilike(chars.nameZh, trimmed),
        ];
        if (isNumeric) {
          conditions.unshift(eq(chars.id, numericId));
        }
        return or(...conditions);
      },
      with: {
        movie: {
          with: {
            movieCategories: { with: { category: true } },
          },
        },
      },
    });

    // Fallback: If still not found and query string is long enough, try partial match
    if (!character && trimmed.length > 2) {
      character = await db.query.characters.findFirst({
        where: (chars, { or, ilike }) =>
          or(
            ilike(chars.name, `%${trimmedWithSpaces}%`),
            ilike(chars.nameEn, `%${trimmedWithSpaces}%`),
            ilike(chars.nameZh, `%${trimmed}%`)
          ),
        with: {
          movie: {
            with: {
              movieCategories: { with: { category: true } },
            },
          },
        },
      });
    }

    if (!character) return null;

    // 2. Fetch episodes featuring this character via episodesCharacter junction
    const epJunctions = await db.query.episodesCharacter.findMany({
      where: eq(schema.episodesCharacter.idCharacter, character.id),
      with: {
        episode: {
          with: {
            movie: { columns: { id: true, name: true, slug: true, imgUrl: true } },
            plan: true,
          },
        },
      },
    });

    let episodesList = (epJunctions as any[])
      .map((j) => j.episode)
      .filter(Boolean)
      .filter((ep: any) => ep.status === 1);

    // Fallback: If junction has 0 episodes, also search by character name in parent movie's episodes
    if (episodesList.length === 0 && character.idMovie) {
      const movieEps = await db.query.episodes.findMany({
        where: (ep, { eq, and }) => and(eq(ep.status, 1), eq(ep.idMovie, character.idMovie!)),
        with: {
          movie: { columns: { id: true, name: true, slug: true, imgUrl: true } },
          plan: true,
        },
      });
      const matched = movieEps.filter(
        (ep: any) =>
          ep.name?.toLowerCase().includes(character.name.toLowerCase()) ||
          slugify(ep.name || "").includes(targetSlug)
      );
      if (matched.length > 0) {
        episodesList = matched;
      }
    }

    // 3. Fetch galleries featuring this character via galleryCharacter junction
    const galJunctions = await db.query.galleryCharacter.findMany({
      where: eq(schema.galleryCharacter.idCharacter, character.id),
      with: {
        gallery: {
          with: {
            movie: { columns: { id: true, name: true, slug: true } },
            plan: true,
            galleryCharacters: {
              with: { character: { columns: { id: true, name: true, slug: true } } },
            },
            images: {
              orderBy: (img, { asc }) => [asc(img.id)],
              columns: { id: true, imgUrl: true },
            },
          },
        },
      },
    });

    let galleriesList = galJunctions
      .map((j) => j.gallery)
      .filter(Boolean)
      .filter((g: any) => g.status === 1);

    // Fallback: If junction has 0 galleries, search galleries in same movie matching character name
    if (galleriesList.length === 0 && character.idMovie) {
      const movieGals = await db.query.aiGalleries.findMany({
        where: (g, { eq, and }) => and(eq(g.status, 1), eq(g.idMovie, character.idMovie!)),
        limit: 24,
        with: {
          movie: { columns: { id: true, name: true, slug: true } },
          plan: true,
          galleryCharacters: {
            with: { character: { columns: { id: true, name: true, slug: true } } },
          },
          images: {
            orderBy: (img, { asc }) => [asc(img.id)],
            columns: { id: true, imgUrl: true },
          },
        },
      });
      const matchedGals = movieGals.filter(
        (g: any) =>
          g.name?.toLowerCase().includes(character.name.toLowerCase()) ||
          slugify(g.name || "").includes(targetSlug)
      );
      if (matchedGals.length > 0) {
        galleriesList = matchedGals;
      }
    }

    const formattedGalleries = galleriesList.map((g: any) => ({
      ...g,
      slug: g.slug || slugify(g.name) || g.id?.toString(),
      imageCount: g.images?.length || 0,
    }));

    // 4. Fetch 6 other characters for recommendation
    const otherCharacters = await db.query.characters.findMany({
      where: (chars, { and, eq, ne }) => and(eq(chars.status, 1), ne(chars.id, character.id)),
      limit: 6,
      with: {
        movie: { columns: { id: true, name: true, slug: true } },
      },
      orderBy: (chars, { desc }) => [desc(chars.id)],
    });

    return {
      character,
      episodes: episodesList,
      galleries: formattedGalleries,
      otherCharacters: otherCharacters || [],
    };
  } catch (err) {
    console.error("Error in getCharacterDetails:", err);
    return null;
  }
});

// ─── Account Leaderboard (Bảng Xếp Hạng Tu Tiên Phàm Nhân Tu Tiên) ─────────
import { getCultivationRealm, getNextRealmProgress, CultivationRealm, CULTIVATION_REALMS } from "@/lib/cultivation";

export interface RankedAccount {
  id: number;
  username: string;
  imgUrl: string | null;
  role: string | null;
  level: number | null;
  views: number;
  rank: number;
  realm: CultivationRealm;
  nextRealm: CultivationRealm | null;
  neededViews: number;
  progressPercent: number;
}

export interface LeaderboardPodiumSlot {
  rank: 1 | 2 | 3;
  account: RankedAccount | null;
}

export interface AccountLeaderboardData {
  top1: LeaderboardPodiumSlot;
  top2: LeaderboardPodiumSlot;
  top3: LeaderboardPodiumSlot;
  rankedList: RankedAccount[];
  totalAccounts: number;
  realms: CultivationRealm[];
}

export const getAccountLeaderboard = cache(async (limit = 100): Promise<AccountLeaderboardData> => {
  try {
    if (!db) {
      return {
        top1: { rank: 1, account: null },
        top2: { rank: 2, account: null },
        top3: { rank: 3, account: null },
        rankedList: [],
        totalAccounts: 0,
        realms: CULTIVATION_REALMS,
      };
    }

    // Chỉ các đạo hữu từ cảnh giới NGUYÊN ANH trở lên (>= 10.000 tu vi) mới đủ điều kiện vào Bảng Xếp Hạng
    const MIN_LEADERBOARD_VIEWS = 10000;

    const allAccounts = await db
      .select({
        id: schema.accounts.id,
        username: schema.accounts.username,
        imgUrl: schema.accounts.imgUrl,
        role: schema.accounts.role,
        level: schema.accounts.level,
        views: schema.accounts.views,
        status: schema.accounts.status,
      })
      .from(schema.accounts)
      .where(and(eq(schema.accounts.status, 1), gte(schema.accounts.views, MIN_LEADERBOARD_VIEWS)))
      .orderBy(desc(schema.accounts.views), asc(schema.accounts.id));

    const totalAccounts = allAccounts.length;

    // Build ranked accounts with cultivation realms
    const rankedList: RankedAccount[] = allAccounts.map((acc, index) => {
      const views = Number(acc.views) || 0;
      const rank = index + 1;
      const realm = getCultivationRealm(views);
      const { nextRealm, neededViews, progressPercent } = getNextRealmProgress(views);

      return {
        id: acc.id,
        username: acc.username,
        imgUrl: acc.imgUrl,
        role: acc.role,
        level: acc.level,
        views,
        rank,
        realm,
        nextRealm,
        neededViews,
        progressPercent,
      };
    });

    const top1Account = rankedList[0] || null;
    const top2Account = rankedList[1] || null;
    const top3Account = rankedList[2] || null;

    return {
      top1: {
        rank: 1,
        account: top1Account,
      },
      top2: {
        rank: 2,
        account: top2Account,
      },
      top3: {
        rank: 3,
        account: top3Account,
      },
      rankedList: rankedList.slice(0, limit),
      totalAccounts,
      realms: CULTIVATION_REALMS,
    };
  } catch (err) {
    console.error("Error in getAccountLeaderboard:", err);
    return {
      top1: { rank: 1, account: null },
      top2: { rank: 2, account: null },
      top3: { rank: 3, account: null },
      rankedList: [],
      totalAccounts: 0,
      realms: CULTIVATION_REALMS,
    };
  }
});



