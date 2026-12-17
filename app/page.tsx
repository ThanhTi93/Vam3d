import type { Metadata } from "next";
import {
  getHotMovies,
  getTopViewedMovies,
  searchMoviesLean,
  getMostViewedEpisodes,
  getLatestEpisodes,
  getLatestGalleries,
  getTopViewedGalleries,
} from "@/lib/db/queries";
import HomeCatalog from "@/components/HomeCatalog";
import { getSiteUrl, buildAggregateRating, getBunnyImageUrl } from "@/lib/utils";

const homeTitle = "Vam3D – Xem Phim Hoạt Hình 3D & Anime Vietsub Thuyết Minh HD";
const homeDescription = "Website xem phim hoạt hình 3D, anime vietsub, thuyết minh Full HD miễn phí hàng đầu cùng kho bộ sưu tập ảnh AI 4K độc quyền cập nhật mỗi ngày tại Vam3D.";

interface HomePageProps {
  searchParams?: Promise<{ q?: string; genre?: string }>;
}

export async function generateMetadata({
  searchParams,
}: HomePageProps): Promise<Metadata> {
  const sp = searchParams ? await searchParams : {};
  const hasFilterQuery = Boolean(sp?.q?.trim() || sp?.genre?.trim());

  return {
    title: hasFilterQuery
      ? `Tìm kiếm: ${sp?.q?.trim() || sp?.genre?.trim()} | Vam3D`
      : homeTitle,
    description: homeDescription,
    alternates: {
      canonical: "/",
    },
    robots: {
      index: !hasFilterQuery,
      follow: true,
    },
    openGraph: {
      title: homeTitle,
      description: homeDescription,
      url: "/",
      type: "website",
      locale: "vi_VN",
      siteName: "Vam3D",
      images: [
        {
          url: "/og-image.jpg",
          width: 1200,
          height: 630,
          alt: homeTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: homeTitle,
      description: homeDescription,
      images: ["/og-image.jpg"],
    },
  };
}

export const revalidate = 3600;

export default async function Home({ searchParams }: HomePageProps) {
  const sp = searchParams ? await searchParams : {};
  const searchQuery = (sp?.q || "").trim();

  let hotMoviesRaw: any[] = [];
  let topViewedMoviesRaw: any[] = [];
  let searchResultsRaw: any[] = [];
  let latestGalleries: any[] = [];
  let topViewedGalleries: any[] = [];
  let latestEpisodes: any[] = [];
  let mostViewedEpisodes: any[] = [];

  try {
    const results = await Promise.all([
      getHotMovies().catch(() => []),
      getTopViewedMovies(5).catch(() => []),
      searchQuery ? searchMoviesLean(searchQuery, 24).catch(() => []) : Promise.resolve([]),
      getLatestGalleries(6).catch(() => []),
      getTopViewedGalleries(6).catch(() => []),
      getLatestEpisodes(4).catch(() => []),
      getMostViewedEpisodes(4).catch(() => []),
    ]);
    hotMoviesRaw = results[0] || [];
    topViewedMoviesRaw = results[1] || [];
    searchResultsRaw = results[2] || [];
    latestGalleries = results[3] || [];
    topViewedGalleries = results[4] || [];
    latestEpisodes = results[5] || [];
    mostViewedEpisodes = results[6] || [];
  } catch (err) {
    console.error("Error loading home page data:", err);
  }

  const hotMovies = (hotMoviesRaw || []).slice(0, 6);

  const formattedHotMovies = (hotMovies || []).map((m: any) => ({
    id: m?.id?.toString() || "",
    slug: m?.slug || "",
    title: m?.name || "",
    originalTitle: m?.originalTitle || "",
    thumbnail: m?.imgUrl || "",
    rating: typeof m?.rating === "string" ? parseFloat(m.rating) : m?.rating || 0.0,
    votes: m?.likeCount || 0,
    description: m?.description || "",
  }));

  const formatSlimCardMovie = (m: any) => ({
    id: m?.id?.toString() || "",
    slug: m?.slug || "",
    title: m?.name || "",
    originalTitle: "",
    thumbnail: m?.imgUrl || "",
    mobileThumbnail: "",
    banner: m?.imgUrl || "",
    category: "phim-le" as any,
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
  });

  const formattedTopMovies = (topViewedMoviesRaw || []).map(formatSlimCardMovie);
  const formattedSearchResults = (searchResultsRaw || []).map(formatSlimCardMovie);

  const trimEpisodeForCard = (ep: any) => ({
    id: ep?.id,
    name: ep?.name || `Tập ${ep?.id}`,
    slug: ep?.slug || "",
    views: ep?.views || 0,
    duration: ep?.duration || 0,
    createdAt: ep?.createdAt ? new Date(ep.createdAt).toISOString() : null,
    banner: ep?.banner || "",
    mobileBanner: ep?.mobileBanner || "",
    idMovie: ep?.idMovie ?? ep?.movie?.id,
    movie: ep?.movie
      ? {
          id: ep.movie.id,
          name: ep.movie.name,
          slug: ep.movie.slug || "",
          imgUrl: ep.movie.imgUrl || "",
          mobileImgUrl: ep.movie.mobileImgUrl || "",
          bannerUrl: ep.movie.bannerUrl || ep.movie.banner || "",
        }
      : undefined,
  });

  const slimMostViewedEpisodes = (mostViewedEpisodes || []).map(trimEpisodeForCard);
  const slimLatestEpisodes = (latestEpisodes || []).map(trimEpisodeForCard);

  const siteUrl = getSiteUrl();

  const homeItemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Phim Hoạt Hình 3D & Anime Đề Cử Hot Nhất",
    description: "Danh sách phim hoạt hình 3D, anime vietsub và bộ sưu tập AI hot nhất tại Vam3D",
    itemListElement: formattedHotMovies.map((m: any, index: number) => {
      const aggregateRating = buildAggregateRating(m.rating, m.votes);

      return {
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "Movie",
          name: m.title,
          alternateName: m.originalTitle || undefined,
          image: m.thumbnail ? getBunnyImageUrl(m.thumbnail, "display") : `${siteUrl}/og-image.jpg`,
          url: `${siteUrl}/movie/${m.slug || m.id}`,
          description: m.description || undefined,
          ...(aggregateRating ? { aggregateRating } : {}),
        },
      };
    }),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(homeItemListJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <div className="flex-1 flex flex-col">
        <HomeCatalog
          movies={formattedTopMovies}
          initialSearchQuery={searchQuery}
          searchResults={searchQuery ? formattedSearchResults : undefined}
          galleries={latestGalleries}
          latestGalleries={latestGalleries}
          topViewedGalleries={topViewedGalleries}
          mostViewedEpisodes={slimMostViewedEpisodes}
          latestEpisodes={slimLatestEpisodes}
        />
      </div>
    </>
  );
}
