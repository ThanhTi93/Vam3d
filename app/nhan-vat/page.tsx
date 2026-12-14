import type { Metadata } from "next";
import { getCharactersPaginated } from "@/lib/db/queries";
import CharactersPageClient from "./CharactersPageClient";

const charactersTitle = "Danh Sách Nhân Vật Anime 3D & Cosplay Hot Nhất | Vam3D";
const charactersDescription = "Khám phá danh sách nhân vật hoạt hình 3D, Anime, Cosplay và Waifu nổi tiếng nhất cùng trọn bộ phim 3D và album ảnh AI 4K sắc nét tại Vam3D.";

interface CharactersPageProps {
  searchParams?: Promise<{ page?: string; q?: string }>;
}

export async function generateMetadata({
  searchParams,
}: CharactersPageProps): Promise<Metadata> {
  const sp = searchParams ? await searchParams : {};
  const hasSearch = Boolean(sp?.q?.trim());
  const currentPage = Math.max(1, Number.parseInt(sp?.page || "1", 10) || 1);
  const canonicalPath = currentPage > 1 ? `/nhan-vat?page=${currentPage}` : "/nhan-vat";
  const pageTitle = currentPage > 1 ? `${charactersTitle} – Trang ${currentPage}` : charactersTitle;

  return {
    title: pageTitle,
    description: charactersDescription,
    alternates: {
      canonical: canonicalPath,
    },
    robots: {
      index: !hasSearch,
      follow: true,
    },
    openGraph: {
      title: pageTitle,
      description: charactersDescription,
      url: canonicalPath,
      type: "website",
      locale: "vi_VN",
      siteName: "Vam3D",
      images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: charactersTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: charactersTitle,
      description: charactersDescription,
      images: ["/og-image.jpg"],
    },
  };
}

export const revalidate = 3600;

export default async function CharactersPage({
  searchParams,
}: CharactersPageProps) {
  const sp = searchParams ? await searchParams : {};
  const page = Math.max(1, Number.parseInt(sp?.page || "1", 10) || 1);
  const q = (sp?.q || "").trim();

  let paged = {
    items: [] as any[],
    page: 1,
    pageSize: 24,
    totalItems: 0,
    totalPages: 1,
  };
  try {
    paged = await getCharactersPaginated({ page, pageSize: 24, q });
  } catch (err) {
    console.error("Error loading characters page:", err);
  }

  return (
    <CharactersPageClient
      characters={paged.items || []}
      initialQuery={q}
      pagination={{
        page: paged.page,
        pageSize: paged.pageSize,
        totalItems: paged.totalItems,
        totalPages: paged.totalPages,
      }}
    />
  );
}
