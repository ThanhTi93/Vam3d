import React from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getGalleryBySlug, getAllGalleriesForStaticParams } from "@/lib/db/queries";
import GalleryDetailClient from "./GalleryDetailClient";
import { getBunnyImageUrl, getSiteUrl } from "@/lib/utils";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export const revalidate = 3600;

export async function generateStaticParams() {
  try {
    const galleries = await getAllGalleriesForStaticParams();
    const params: { slug: string }[] = [];
    const seenSlugs = new Set<string>();

    for (const g of galleries || []) {
      const primarySlug = g.slug || g.id.toString();
      if (primarySlug && !seenSlugs.has(primarySlug)) {
        seenSlugs.add(primarySlug);
        params.push({ slug: primarySlug });
      }
    }

    return params;
  } catch {
    return [];
  }
}

function formatGalleryTitle(gallery: any): string {
  const rawTitle = gallery.name ? gallery.name.trim() : "";
  if (rawTitle && (rawTitle.includes("| Vam 3D Hentai") || rawTitle.includes("| Vam3D"))) {
    return rawTitle;
  }

  const charNames: string[] = (gallery.galleryCharacters || [])
    .map((gc: any) => gc.character?.name)
    .filter(Boolean);

  if (charNames.length > 0) {
    const mainChar = charNames[0];
    let cleanBstName = rawTitle;
    const regex = new RegExp(`^${mainChar}\\s*[-–—:]*\\s*`, "i");
    cleanBstName = cleanBstName.replace(regex, "").trim();

    const bstPart = cleanBstName ? ` ${cleanBstName}` : " Tuyệt Mỹ";
    return `${mainChar} – Ảnh 3D 18+${bstPart} | Vam 3D Hentai 4K`;
  }

  return rawTitle ? `${rawTitle} | Vam 3D Hentai 4K` : `Ảnh 3D 18+ Mỹ Nhân Tuyệt Sắc | Vam 3D Hentai 4K`;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getGalleryBySlug(slug);

  if (!data || !data.gallery) {
    return {
      title: "Không Tìm Thấy Bộ Sưu Tập | Vam3D",
      description: "Bộ sưu tập ảnh AI bạn tìm kiếm không tồn tại hoặc đã được cập nhật lại.",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const gallery = data.gallery as any;
  const siteUrl = getSiteUrl();
  const galleryUrl = `${siteUrl}/gallery/${gallery.slug || gallery.id}`;
  const firstImage = gallery.images?.[0]?.imgUrl;
  const posterUrl = firstImage ? getBunnyImageUrl(firstImage, "display") : `${siteUrl}/og-image.jpg`;

  const title = formatGalleryTitle(gallery);

  const charNames: string[] = (gallery.galleryCharacters || [])
    .map((gc: any) => gc.character?.name)
    .filter(Boolean);
  const charListStr = charNames.length > 0 ? `nhân vật ${charNames.join(", ")}` : "";
  const movieStr = gallery.movie?.name ? `trong phim ${gallery.movie.name}` : "";

  const cleanDbDesc = (gallery.description || "").replace(/\s+/g, " ").trim();
  const rawDescription = cleanDbDesc.length >= 80
    ? cleanDbDesc
    : cleanDbDesc
      ? `${cleanDbDesc} Trọn bộ ảnh AI 3D ${charListStr} ${movieStr} sắc nét 4K tại Vam3D.`
      : `Xem trọn bộ ảnh AI 3D ${charNames[0] || gallery.name} ${movieStr} gồm ${gallery.imageCount || gallery.images?.length || 0} ảnh sắc nét 4K độc quyền tại Vam3D.`;
  const normalizedDesc = rawDescription.replace(/\s+/g, " ").trim();
  const description =
    normalizedDesc.length <= 160
      ? normalizedDesc
      : `${normalizedDesc.slice(0, 157).replace(/\s+\S*$/, "")}...`;

  return {
    title,
    description,
    keywords: [
      gallery.name,
      ...charNames.slice(0, 3),
      ...(gallery.movie?.name ? [gallery.movie.name] : []),
      "Vam3D",
    ].filter(Boolean) as string[],
    alternates: {
      canonical: galleryUrl,
    },
    openGraph: {
      type: "article",
      url: galleryUrl,
      title,
      description,
      images: [
        {
          url: posterUrl,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [posterUrl],
    },
  };
}

export default async function GalleryDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const data = await getGalleryBySlug(slug);

  if (!data || !data.gallery) {
    notFound();
  }

  const gallery = data.gallery as any;
  if (gallery.slug && slug !== gallery.slug) {
    permanentRedirect(`/gallery/${gallery.slug}`);
  }
  const relatedGalleries = data.relatedGalleries || [];
  const siteUrl = getSiteUrl();
  const galleryUrl = `${siteUrl}/gallery/${gallery.slug || gallery.id}`;

  const firstImage = gallery.images?.[0]?.imgUrl;
  const posterUrl = firstImage ? getBunnyImageUrl(firstImage, "display") : `${siteUrl}/og-image.jpg`;

  const galleryTitle = formatGalleryTitle(gallery);

  // JSON-LD ImageGallery Schema
  const jsonLdGallery = {
    "@context": "https://schema.org",
    "@type": "ImageGallery",
    name: galleryTitle,
    description: gallery.description || `Trọn bộ ${galleryTitle} sắc nét 4K tại Vam 3D Hentai.`,
    url: galleryUrl,
    image: posterUrl,
    numberOfItems: gallery.imageCount || gallery.images?.length || 0,
    associatedMedia: (gallery.images || []).slice(0, 30).map((img: any, idx: number) => ({
      "@type": "ImageObject",
      contentUrl: getBunnyImageUrl(img.imgUrl, "display"),
      thumbnailUrl: getBunnyImageUrl(img.imgUrl, "thumb"),
      name: `${galleryTitle} - Ảnh #${idx + 1}`,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLdGallery).replace(/</g, "\\u003c"),
        }}
      />
      <React.Suspense fallback={<div className="min-h-screen bg-[#090a0f]" />}>
        <GalleryDetailClient
          gallery={gallery}
          relatedGalleries={relatedGalleries}
        />
      </React.Suspense>
    </>
  );
}
