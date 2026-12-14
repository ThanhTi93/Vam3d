import type { Metadata } from "next";
import { getGalleriesPublicPaginated, getGalleryFilterOptions } from "@/lib/db/queries";
import GalleryPageClient from "./GalleryPageClient";

const galleryPageTitle = "Kho Ảnh 3D 18+, Ảnh Sex Vam 3D Hentai Cực Nét 4K | Vam3D";
const galleryPageDescription = "Tổng hợp các bộ sưu tập ảnh 3D 18+, ảnh sex Vam 3D, cosplay AI Hentai 3D Trung Quốc sắc nét 4K không che độc quyền cập nhật mỗi ngày tại Vam3D.";

export const revalidate = 3600;

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const resolved = (await searchParams) || {};
  const hasFilters = Boolean(
    (typeof resolved.character === "string" && resolved.character !== "all") ||
      (typeof resolved.movie === "string" && resolved.movie !== "all") ||
      (typeof resolved.plan === "string" && resolved.plan !== "all") ||
      (typeof resolved.sortBy === "string" && resolved.sortBy !== "newest"),
  );
  const currentPage = Math.max(
    1,
    Number.parseInt(
      typeof resolved.page === "string" ? resolved.page : "1",
      10,
    ) || 1,
  );
  const canonicalPath = currentPage > 1 ? `/gallery?page=${currentPage}` : "/gallery";
  const pageTitle =
    currentPage > 1 ? `${galleryPageTitle} – Trang ${currentPage}` : galleryPageTitle;

  return {
    title: pageTitle,
    description: galleryPageDescription,
    alternates: {
      canonical: canonicalPath,
    },
    robots: {
      index: !hasFilters,
      follow: true,
    },
    openGraph: {
      title: pageTitle,
      description: galleryPageDescription,
      url: canonicalPath,
      type: "website",
      locale: "vi_VN",
      siteName: "Vam3D",
      images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: pageTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description: galleryPageDescription,
      images: ["/og-image.jpg"],
    },
  };
}

export default async function GalleryPage({ searchParams }: PageProps) {
  const resolvedSearchParams = (await searchParams) || {};
  const characterParam = typeof resolvedSearchParams?.character === "string" ? resolvedSearchParams.character : undefined;
  const movieParam = typeof resolvedSearchParams?.movie === "string" ? resolvedSearchParams.movie : undefined;
  const planParam = typeof resolvedSearchParams?.plan === "string" ? resolvedSearchParams.plan : undefined;
  const sortByParam = typeof resolvedSearchParams?.sortBy === "string" ? resolvedSearchParams.sortBy : undefined;
  const pageParam = Math.max(
    1,
    Number.parseInt(
      typeof resolvedSearchParams?.page === "string" ? resolvedSearchParams.page : "1",
      10,
    ) || 1,
  );

  let initialData: any = { galleries: [], totalCount: 0 };
  let filterOptions: any = { movies: [], characters: [] };

  try {
    const results = await Promise.all([
      getGalleriesPublicPaginated({ 
        page: pageParam, 
        limit: 12,
        characterId: characterParam || "all",
        movieId: movieParam || "all",
        plan: planParam || "all",
        sortBy: sortByParam || "newest"
      }).catch(() => ({ galleries: [], totalCount: 0 })),
      getGalleryFilterOptions().catch(() => ({ movies: [], characters: [] }))
    ]);
    initialData = results[0] || { galleries: [], totalCount: 0 };
    filterOptions = results[1] || { movies: [], characters: [] };
  } catch (err) {
    console.error("Error in GalleryPage:", err);
  }

  return (
    <GalleryPageClient 
      initialGalleries={initialData?.galleries || []} 
      initialTotalCount={initialData?.totalCount || 0}
      filterMovies={filterOptions?.movies || []}
      filterCharacters={filterOptions?.characters || []}
      initialFilters={{
        character: characterParam || "all",
        movie: movieParam || "all",
        plan: planParam || "all",
        sortBy: sortByParam || "newest",
      }}
    />
  );
}
