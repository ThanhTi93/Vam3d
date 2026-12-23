import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import {
  getMoviesByCategoryPaginated,
  getTopViewedMovies,
  getAllCategories,
  getLatestEpisodesByMovieIds,
} from "@/lib/db/queries";
import CategoryCatalog from "@/components/CategoryCatalog";
import Breadcrumbs from "@/components/Breadcrumbs";
import { slugify, getSiteUrl, getBunnyImageUrl } from "@/lib/utils";
import {
  CATEGORY_CANONICAL_ALIASES,
  getCategoryDetails,
  findMatchingCategory,
} from "@/lib/categories";

interface PageProps {
  params: Promise<{ categoryName: string }>;
  searchParams?: Promise<{ page?: string; q?: string; genre?: string }>;
}

// Generate dynamic metadata for search engine indexing
export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { categoryName } = await params;
  const sp = searchParams ? await searchParams : {};
  const hasFilterQuery = Boolean(sp?.q?.trim() || sp?.genre?.trim());
  const currentPage = Math.max(1, Number.parseInt(sp?.page || "1", 10) || 1);

  let categories: any[] = [];
  try {
    categories = (await getAllCategories()) || [];
  } catch {}

  const { decoded, dbCategory: cat, defaultCategory } = findMatchingCategory(categoryName, categories, slugify);

  if (!cat && !defaultCategory) {
    return {
      title: "Không Tìm Thấy Danh Mục | Vam3D",
      description: "Danh mục bạn tìm kiếm không tồn tại hoặc đã bị gỡ bỏ.",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const categoryDetails = getCategoryDetails(decoded, cat);
  const titleName = categoryDetails.name;
  const siteUrl = getSiteUrl();
  const canonicalSlug = cat?.slug || defaultCategory?.slug || encodeURIComponent(categoryName);
  const categoryUrl =
    currentPage > 1
      ? `${siteUrl}/${canonicalSlug}?page=${currentPage}`
      : `${siteUrl}/${canonicalSlug}`;
  
  const isImageCategory = titleName.toLowerCase().startsWith("ảnh") || titleName.toLowerCase().includes("bộ sưu tập");
  const baseTitle = isImageCategory
    ? `${titleName} 4K Sắc Nét Mới Nhất 2026 | Vam3D`
    : `Phim ${titleName} Vietsub 4K Mới Nhất 2026 | Vam3D`;
  const title = currentPage > 1 ? `${baseTitle} – Trang ${currentPage}` : baseTitle;

  const description = (
    categoryDetails.description ||
    `Tuyển tập ${isImageCategory ? "ảnh" : "phim"} ${titleName} chất lượng cao 4K / Full HD, cập nhật nhanh nhất tại Vam3D.`
  ).slice(0, 160);

  const keywords = categoryDetails.keywords && categoryDetails.keywords.length > 0
    ? categoryDetails.keywords
    : [
        titleName,
        `phim ${titleName}`,
        `phim ${titleName} vietsub`,
        `xem phim ${titleName}`,
        `phim ${titleName} moi nhat`,
        `phim 3d ${titleName}`,
        `hoat hinh 3d ${titleName}`,
        "vam3d",
        "phim 3d online",
      ];

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: categoryUrl,
    },
    openGraph: {
      title,
      description,
      url: categoryUrl,
      type: "website",
      siteName: "Vam3D - Xem Phim 3D Online",
      images: [
        {
          url: `${siteUrl}/og-image.jpg`,
          width: 1200,
          height: 630,
          alt: `Phim ${titleName} Vietsub HD | Vam3D`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${siteUrl}/og-image.jpg`],
    },
    robots: {
      index: !hasFilterQuery,
      follow: true,
      googleBot: {
        index: !hasFilterQuery,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

export const revalidate = 3600;

export async function generateStaticParams() {
  return [
    { categoryName: "phim-le" },
    { categoryName: "phim-bo" },
    { categoryName: "chieu-rap" },
    { categoryName: "hoat-hinh" },
    { categoryName: "sex-ai" },
    { categoryName: "sex-3d" },
    { categoryName: "hentai-3d" },
  ];
}

export default async function DynamicCategoryPage({
  params,
  searchParams,
}: PageProps) {
  const { categoryName } = await params;
  const sp = searchParams ? await searchParams : {};
  const requestedPage = Math.max(1, Number.parseInt(sp?.page || "1", 10) || 1);
  const pageSize = 16;

  let allDbCategories: any[] = [];
  try {
    allDbCategories = (await getAllCategories()) || [];
  } catch {}

  const {
    decoded: decodedCategory,
    inputSlug,
    dbCategory: targetCategory,
    defaultCategory,
  } = findMatchingCategory(categoryName, allDbCategories, slugify);

  const aliasTarget =
    CATEGORY_CANONICAL_ALIASES[inputSlug] ||
    (targetCategory?.slug
      ? CATEGORY_CANONICAL_ALIASES[targetCategory.slug.toLowerCase()]
      : undefined);
  if (aliasTarget) {
    permanentRedirect(aliasTarget);
  }

  if (!targetCategory && !defaultCategory) {
    notFound();
  }

  const categoryDetails = getCategoryDetails(decodedCategory, targetCategory);
  const titleName = categoryDetails.name;
  const siteUrl = getSiteUrl();
  const canonicalSlug = targetCategory?.slug || defaultCategory?.slug || encodeURIComponent(categoryName);
  const categoryUrl = `${siteUrl}/${canonicalSlug}`;

  let movies: any[] = [];
  let topMovies: any[] = [];
  let latestCategoryEpisodes: any[] = [];
  let paginationMeta = {
    page: requestedPage,
    pageSize,
    totalItems: 0,
    totalPages: 1,
  };
  try {
    const [pagedResult, sidebarTopMovies] = await Promise.all([
      getMoviesByCategoryPaginated({
        categoryIdentifier:
          targetCategory?.slug || targetCategory?.name || decodedCategory,
        page: requestedPage,
        pageSize,
      }),
      getTopViewedMovies(5).catch(() => []),
    ]);
    movies = pagedResult.items || [];
    topMovies = sidebarTopMovies || [];
    paginationMeta = {
      page: pagedResult.page,
      pageSize: pagedResult.pageSize,
      totalItems: pagedResult.totalItems,
      totalPages: pagedResult.totalPages,
    };

    const movieIds = movies
      .map((m: any) => Number(m?.id))
      .filter((id: number) => Number.isFinite(id) && id > 0);
    if (movieIds.length > 0) {
      const epsRaw = await getLatestEpisodesByMovieIds(movieIds, 8).catch(() => []);
      latestCategoryEpisodes = (epsRaw || []).map((ep: any) => ({
        id: ep.id,
        name: ep.name || `Tập ${ep.id}`,
        slug: ep.slug || "",
        banner: ep.banner || "",
        views: ep.views || 0,
        duration: ep.duration || 0,
        createdAt: ep.createdAt ? new Date(ep.createdAt).toISOString() : null,
        idMovie: ep.idMovie ?? ep.movie?.id,
        plan: ep.plan ? { name: ep.plan.name, level: ep.plan.level } : null,
        movie: ep.movie
          ? {
              id: ep.movie.id,
              name: ep.movie.name,
              slug: ep.movie.slug || "",
              imgUrl: ep.movie.imgUrl || "",
            }
          : undefined,
      }));
    }
  } catch (err) {
    console.error("Error loading category movies:", err);
  }

  // Format to slim Movie model shape for client catalog (avoids ~650KB bloated RSC episode payload)
  const formatSlimMovie = (m: any) => ({
    id: m?.id?.toString() || "",
    slug: m?.slug || "",
    title: m?.name || "",
    originalTitle: m?.originalTitle || "",
    thumbnail: m?.imgUrl || "",
    mobileThumbnail: m?.mobileImgUrl || "",
    banner: m?.banner || m?.imgUrl || "",
    category: (m?.movieCategories?.[0]?.category?.name === "phim-bo" ? "phim-bo" : 
              m?.movieCategories?.[0]?.category?.name === "hoat-hinh" ? "hoat-hinh" :
              m?.movieCategories?.[0]?.category?.name === "chieu-rap" ? "chieu-rap" : "phim-le") as any,
    genres: m?.movieCategories?.map((mc: any) => mc?.category?.name).filter(Boolean) || [],
    rating: typeof m?.rating === "string" ? parseFloat(m?.rating) : m?.rating || 0.0,
    votes: m?.likeCount || 0,
    year: m?.year || 2026,
    duration: m?.duration ? `${m.duration} phút` : "—",
    quality: m?.quality || "HD",
    sub: m?.sub || "Vietsub",
    director: "—",
    cast: [],
    description: "",
    videoUrl: "",
    views: m?.views ?? m?.viewCount ?? 0,
    isHot: m?.isHot || false,
    episodeCount: m?.episodeCount ?? 0,
    galleryCount: m?.galleryCount ?? 0,
    episodes: [],
  });

  const formattedMovies = (movies || []).map(formatSlimMovie);
  const formattedAllMovies = (topMovies || []).map(formatSlimMovie);

  // Build JSON-LD Collection & ItemList Schemas for SEO
  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `Phim ${titleName} Vietsub Mới Nhất`,
    description: categoryDetails.description,
    url: categoryUrl,
    inLanguage: "vi-VN",
    publisher: {
      "@type": "Organization",
      name: "Vam3D",
      url: siteUrl,
      logo: {
        "@type": "ImageObject",
        url: `${siteUrl}/logo.png`,
      },
    },
    mainEntity: {
      "@type": "ItemList",
      name: `Danh Sách Phim ${titleName}`,
      numberOfItems: paginationMeta.totalItems || formattedMovies.length,
      itemListElement: formattedMovies.slice(0, 24).map((movie, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${siteUrl}/movie/${movie.slug || movie.id}`,
        name: movie.title,
        image: getBunnyImageUrl(movie.thumbnail || movie.banner, "display"),
      })),
    },
  };

  const faqSchema = categoryDetails.faqs && categoryDetails.faqs.length > 0
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: categoryDetails.faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      }
    : null;

  return (
    <>
      {/* Dynamic JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(collectionSchema).replace(/</g, "\\u003c"),
        }}
      />
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c"),
          }}
        />
      )}

      <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-4">
        <Breadcrumbs items={[{ label: titleName, href: `/${canonicalSlug}` }]} />
        <CategoryCatalog
          categoryTitle={titleName}
          categorySlug={categoryDetails.slug || inputSlug}
          categoryDescription={categoryDetails.description || ""}
          categoryLongDescription={categoryDetails.longDescription || ""}
          categoryHighlights={categoryDetails.highlights || []}
          categoryFaqs={categoryDetails.faqs || []}
          movies={formattedMovies}
          allMovies={formattedAllMovies}
          latestEpisodes={latestCategoryEpisodes}
          serverPagination={paginationMeta}
          allCategories={allDbCategories
            .map((c) => ({
              id: c.id,
              name: c.name,
              slug: c.slug || slugify(c.name),
            }))
            .filter((c) => !CATEGORY_CANONICAL_ALIASES[c.slug.toLowerCase()])}
        />
      </div>
    </>
  );
}

