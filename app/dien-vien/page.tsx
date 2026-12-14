import type { Metadata } from "next";
import { getActorsPaginated } from "@/lib/db/queries";
import ActorsPageClient from "./ActorsPageClient";

const actorsTitle = "Danh Sách Diễn Viên & Mỹ Nhân Cosplay 3D Hot Nhất | Vam3D";
const actorsDescription = "Tổng hợp danh sách diễn viên, người mẫu và mỹ nhân cosplay 3D nổi bật nhất cùng các bộ phim hoạt hình 3D Vietsub chất lượng cao Full HD tại Vam3D.";

interface ActorsPageProps {
  searchParams?: Promise<{ page?: string; q?: string }>;
}

export async function generateMetadata({
  searchParams,
}: ActorsPageProps): Promise<Metadata> {
  const sp = searchParams ? await searchParams : {};
  const hasSearch = Boolean(sp?.q?.trim());
  const currentPage = Math.max(1, Number.parseInt(sp?.page || "1", 10) || 1);
  const canonicalPath = currentPage > 1 ? `/dien-vien?page=${currentPage}` : "/dien-vien";
  const pageTitle = currentPage > 1 ? `${actorsTitle} – Trang ${currentPage}` : actorsTitle;

  return {
    title: pageTitle,
    description: actorsDescription,
    alternates: {
      canonical: canonicalPath,
    },
    robots: {
      index: !hasSearch,
      follow: true,
    },
    openGraph: {
      title: pageTitle,
      description: actorsDescription,
      url: canonicalPath,
      type: "website",
      locale: "vi_VN",
      siteName: "Vam3D",
      images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: actorsTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: actorsTitle,
      description: actorsDescription,
      images: ["/og-image.jpg"],
    },
  };
}

export const revalidate = 3600;

export default async function ActorsPage({ searchParams }: ActorsPageProps) {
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
    paged = await getActorsPaginated({ page, pageSize: 24, q });
  } catch (err) {
    console.error("Error loading actors page:", err);
  }

  return (
    <ActorsPageClient
      actors={paged.items || []}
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
