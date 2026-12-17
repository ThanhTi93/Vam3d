import type { Metadata } from "next";
import { getMoviesPaginated, getTopViewedMovies } from "@/lib/db/queries";
import CategoryCatalog from "@/components/CategoryCatalog";
import Breadcrumbs from "@/components/Breadcrumbs";
import { getSiteUrl, getBunnyImageUrl } from "@/lib/utils";

const phimHotTitle = "Phim Hot Đề Cử Mới Nhất 2026 – Phim 3D Vietsub HD | Vam3D";
const phimHotDescription = "Tuyển tập phim hot, phim hoạt hình 3D, phim bộ và phim lẻ hay được cộng đồng đề cử xem nhiều nhất chất lượng Full HD / 4K Vietsub cập nhật liên tục tại Vam3D.";

interface PhimHotPageProps {
  searchParams?: Promise<{ page?: string; q?: string; genre?: string }>;
}

export async function generateMetadata({
  searchParams,
}: PhimHotPageProps): Promise<Metadata> {
  const sp = searchParams ? await searchParams : {};
  const hasFilterQuery = Boolean(sp?.q?.trim() || sp?.genre?.trim());
  const currentPage = Math.max(1, Number.parseInt(sp?.page || "1", 10) || 1);
  const canonicalPath = currentPage > 1 ? `/phim-hot?page=${currentPage}` : "/phim-hot";
  const pageTitle = currentPage > 1 ? `${phimHotTitle} – Trang ${currentPage}` : phimHotTitle;

  return {
    title: pageTitle,
    description: phimHotDescription,
    alternates: {
      canonical: canonicalPath,
    },
    robots: {
      index: !hasFilterQuery,
      follow: true,
    },
    openGraph: {
      title: pageTitle,
      description: phimHotDescription,
      url: canonicalPath,
      type: "website",
      locale: "vi_VN",
      siteName: "Vam3D",
      images: [
        {
          url: "/og-image.jpg",
          width: 1200,
          height: 630,
          alt: phimHotTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: phimHotTitle,
      description: phimHotDescription,
      images: ["/og-image.jpg"],
    },
  };
}

export const revalidate = 3600;

export default async function PhimHotPage({ searchParams }: PhimHotPageProps) {
  const sp = searchParams ? await searchParams : {};
  const requestedPage = Math.max(1, Number.parseInt(sp?.page || "1", 10) || 1);
  const pageSize = 16;

  let moviesRaw: any[] = [];
  let topMoviesRaw: any[] = [];
  let paginationMeta = {
    page: requestedPage,
    pageSize,
    totalItems: 0,
    totalPages: 1,
  };

  try {
    const [paged, topMovies] = await Promise.all([
      getMoviesPaginated({ page: requestedPage, pageSize }),
      getTopViewedMovies(5).catch(() => []),
    ]);
    moviesRaw = paged.items || [];
    topMoviesRaw = topMovies || [];
    paginationMeta = {
      page: paged.page,
      pageSize: paged.pageSize,
      totalItems: paged.totalItems,
      totalPages: paged.totalPages,
    };
  } catch (err) {
    console.error("Error loading hot movies page:", err);
  }

  const formatSlimMovie = (m: any) => ({
    id: m?.id?.toString() || "",
    slug: m?.slug || "",
    title: m?.name || "",
    originalTitle: "",
    thumbnail: m?.imgUrl || "",
    mobileThumbnail: "",
    banner: m?.imgUrl || "",
    category: (m?.movieCategories?.[0]?.category?.name === "phim-bo"
      ? "phim-bo"
      : m?.movieCategories?.[0]?.category?.name === "hoat-hinh"
        ? "hoat-hinh"
        : m?.movieCategories?.[0]?.category?.name === "chieu-rap"
          ? "chieu-rap"
          : "phim-le") as any,
    genres:
      m?.movieCategories?.map((mc: any) => mc?.category?.name).filter(Boolean) ||
      [],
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
    isHot: true,
    episodeCount: m?.episodeCount ?? 0,
    galleryCount: m?.galleryCount ?? 0,
    episodes: [],
  });

  const formattedMovies = moviesRaw.map(formatSlimMovie);
  const formattedTopMovies = topMoviesRaw.map(formatSlimMovie);

  const siteUrl = getSiteUrl();
  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Phim Hot Đề Cử Vietsub Mới Nhất",
    description: phimHotDescription,
    url: `${siteUrl}/phim-hot`,
    inLanguage: "vi-VN",
    mainEntity: {
      "@type": "ItemList",
      name: "Danh Sách Phim Hot Đề Cử",
      numberOfItems: paginationMeta.totalItems || formattedMovies.length,
      itemListElement: formattedMovies.slice(0, 16).map((movie, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${siteUrl}/movie/${movie.slug || movie.id}`,
        name: movie.title,
        image: getBunnyImageUrl(movie.thumbnail || movie.banner, "display"),
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(collectionSchema).replace(/</g, "\\u003c"),
        }}
      />
      <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-4">
        <Breadcrumbs items={[{ label: "Phim Hot Đề Cử", href: "/phim-hot" }]} />
        <CategoryCatalog
          categoryTitle="Hot Đề Cử"
          categorySlug="phim-hot"
          categoryDescription="Tuyển tập những bộ phim hoạt hình 3D hot nhất, được xem nhiều nhất và đánh giá cao nhất bởi cộng đồng. Chất lượng Full HD / 4K, Vietsub chuẩn cập nhật liên tục."
          categoryHighlights={[
            "Phim đề cử xem nhiều nhất",
            "Chất lượng Full HD & 4K",
            "Vietsub mượt mà",
            "Cập nhật liên tục",
          ]}
          movies={formattedMovies}
          allMovies={formattedTopMovies}
          serverPagination={paginationMeta}
        />
      </div>
    </>
  );
}
