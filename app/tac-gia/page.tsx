import React from "react";
import type { Metadata } from "next";
import { getAuthorsPaginated } from "@/lib/db/queries";
import AuthorsPageClient from "./AuthorsPageClient";
import { getSiteUrl } from "@/lib/utils";

export const revalidate = 3600;

interface AuthorsPageProps {
  searchParams?: Promise<{ page?: string; q?: string }>;
}

export async function generateMetadata({
  searchParams,
}: AuthorsPageProps): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const sp = searchParams ? await searchParams : {};
  const hasSearch = Boolean(sp?.q?.trim());
  const currentPage = Math.max(1, Number.parseInt(sp?.page || "1", 10) || 1);

  const baseTitle = "Danh Sách Tác Giả & Tác Phẩm Hoạt Hình 3D Nổi Tiếng | Vam3D";
  const title = currentPage > 1 ? `${baseTitle} – Trang ${currentPage}` : baseTitle;
  const description =
    "Tổng hợp danh sách tác giả tiểu thuyết tiên hiệp, huyền huyễn và hoạt hình 3D nổi tiếng như Đường Gia Tam Thiếu, Thiên Tàm Thổ Đậu, Vong Ngữ tại Vam3D.";

  const canonicalUrl =
    currentPage > 1 ? `${siteUrl}/tac-gia?page=${currentPage}` : `${siteUrl}/tac-gia`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: {
      index: !hasSearch,
      follow: true,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "website",
      images: [
        {
          url: `${siteUrl}/og-image.jpg`,
          width: 1200,
          height: 630,
          alt: "Vam3D - Tác Giả",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${siteUrl}/og-image.jpg`],
    },
  };
}

export default async function AuthorsPage({ searchParams }: AuthorsPageProps) {
  const sp = searchParams ? await searchParams : {};
  const page = Math.max(1, Number.parseInt(sp?.page || "1", 10) || 1);
  const q = (sp?.q || "").trim();

  let authors: any[] = [];
  let pagination = { page: 1, pageSize: 18, totalItems: 0, totalPages: 1 };
  try {
    const paged = await getAuthorsPaginated({ page, pageSize: 18, q });
    authors = paged.items || [];
    pagination = {
      page: paged.page,
      pageSize: paged.pageSize,
      totalItems: paged.totalItems,
      totalPages: paged.totalPages,
    };
  } catch (err) {
    console.error("Error loading authors page:", err);
  }

  const siteUrl = getSiteUrl();

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Danh Sách Tác Giả Phim Hoạt Hình 3D",
    description: "Tổng hợp các tác giả tiểu thuyết và phim hoạt hình 3D nổi tiếng tại Vam3D",
    numberOfItems: pagination.totalItems || authors.length,
    itemListElement: authors.map((author: any, idx: number) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "Person",
        name: author.name,
        description: author.description || `Tác giả sáng tác các bộ phim hoạt hình 3D đặc sắc tại Vam3D.`,
        url: `${siteUrl}/tac-gia/${author.slug || author.id}`,
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(itemListJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <AuthorsPageClient
        authors={authors}
        initialQuery={q}
        pagination={pagination}
      />
    </>
  );
}
