"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, User2, ChevronRight } from "lucide-react";
import { getBunnyImageUrl } from "@/lib/utils";
import AdGalleryNativeBanner from "@/components/AdGalleryNativeBanner";
import ServerPaginationBar from "@/components/ServerPaginationBar";

interface Character {
  id: number;
  name: string;
  slug?: string | null;
  nameEn?: string | null;
  nameZh?: string | null;
  imgUrl: string | null;
  movie?: { id: number; name: string } | null;
}

interface CharactersPageClientProps {
  characters: Character[];
  initialQuery?: string;
  pagination?: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export default function CharactersPageClient({
  characters,
  initialQuery = "",
  pagination,
}: CharactersPageClientProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState(initialQuery);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    router.push(trimmed ? `/nhan-vat?q=${encodeURIComponent(trimmed)}` : "/nhan-vat");
  };

  const filteredCharacters =
    searchQuery.trim() === initialQuery.trim()
      ? characters
      : characters.filter((c) => {
          const q = searchQuery.toLowerCase();
          return (
            c.name.toLowerCase().includes(q) ||
            (c.nameEn && c.nameEn.toLowerCase().includes(q)) ||
            (c.nameZh && c.nameZh.toLowerCase().includes(q)) ||
            (c.movie && c.movie.name.toLowerCase().includes(q))
          );
        });

  return (
    <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-6 mb-8">
        <div>
          <h1 className="text-2xl font-black text-white uppercase tracking-wider bg-gradient-to-r from-orange-500 to-amber-400 bg-clip-text text-transparent">
            Danh sách nhân vật
          </h1>
          <p className="text-gray-400 text-xs mt-1">
            Tổng hợp các nhân vật Anime/Cosplay trong kho lưu trữ
          </p>
        </div>

        {/* Search Box */}
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-80">
          <input
            type="text"
            placeholder="Tìm theo tên Việt, Anh, Trung (Enter)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#131520] border border-white/5 rounded-full py-2 pl-4 pr-10 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:border-orange-500 transition-colors"
          />
          <button
            type="submit"
            aria-label="Tìm nhân vật"
            className="absolute right-3.5 top-2.5 text-gray-500 hover:text-orange-400"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </div>

      <AdGalleryNativeBanner className="mb-8" refreshKey="nhan-vat-index" />

      {/* Grid List */}
      {filteredCharacters.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6">
          {filteredCharacters.map((c) => (
            <Link
              key={c.id}
              href={`/nhan-vat/${c.slug || c.id}`}
              className="group relative bg-[#131520] border border-white/10 hover:border-orange-500/50 rounded-2xl overflow-hidden shadow-xl aspect-[2/3] transition-all duration-300 hover:shadow-orange-500/10 hover:-translate-y-1 block cursor-pointer"
            >
              {/* Profile Background Image */}
              {c.imgUrl ? (
                <Image
                  src={getBunnyImageUrl(c.imgUrl, "display")}
                  alt={c.name}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                  sizes="(max-width: 768px) 50vw, 20vw"
                />
              ) : (
                <div className="absolute inset-0 bg-[#0d0e15] flex items-center justify-center">
                  <User2 className="w-12 h-12 text-gray-700" />
                </div>
              )}

              {/* Hover Badge */}
              <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-300 z-20">
                <span className="text-[10px] font-bold text-white bg-orange-500/90 px-3 py-1.5 rounded-full shadow-lg scale-90 group-hover:scale-100 transition-transform duration-300 flex items-center gap-1">
                  <span>Xem Chi Tiết</span>
                  <ChevronRight className="w-3 h-3" />
                </span>
              </div>

              {/* Text Info Overlay floating ON TOP of Image */}
              <div className="absolute inset-x-0 bottom-0 p-3 pt-10 bg-gradient-to-t from-black/95 via-black/70 to-transparent z-10 flex flex-col items-center text-center justify-end pointer-events-none">
                {/* Main Name */}
                <h3 className="text-xs sm:text-sm font-black text-white group-hover:text-orange-400 transition-colors line-clamp-1 drop-shadow-md">
                  {c.name}
                </h3>

                {/* EN & ZH Sub-names */}
                {(c.nameEn || c.nameZh) && (
                  <p className="text-[10px] text-gray-300 font-medium line-clamp-1 mt-0.5 drop-shadow">
                    {[c.nameEn, c.nameZh].filter(Boolean).join(" · ")}
                  </p>
                )}

                {/* Movie Tag */}
                {c.movie?.name && (
                  <span className="text-[9px] font-bold text-amber-300 bg-black/60 backdrop-blur-md px-2 py-0.5 rounded-full mt-1.5 line-clamp-1 border border-amber-500/30 shadow-md">
                    🎬 {c.movie.name}
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 bg-[#131520]/20 rounded-2xl border border-white/5 text-center">
          <User2 className="w-16 h-16 text-gray-600 mb-4 stroke-1" />
          <h3 className="text-lg font-bold text-gray-300 mb-1">
            Không tìm thấy nhân vật nào
          </h3>
          <p className="text-gray-500 text-xs">
            Thử tìm kiếm với tên hoặc từ khoá khác.
          </p>
        </div>
      )}

      {pagination && (
        <ServerPaginationBar
          basePath="/nhan-vat"
          page={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.totalItems}
          pageSize={pagination.pageSize}
          itemLabel="nhân vật"
          queryParams={{ q: initialQuery || undefined }}
        />
      )}
    </main>
  );
}
