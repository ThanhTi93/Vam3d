"use client";

import React, { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Search, User } from "lucide-react";
import { getBunnyImageUrl } from "@/lib/utils";
import ServerPaginationBar from "@/components/ServerPaginationBar";

interface Actor {
  id: number;
  name: string;
  imgUrl: string | null;
}

interface ActorsPageClientProps {
  actors: Actor[];
  initialQuery?: string;
  pagination?: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export default function ActorsPageClient({
  actors,
  initialQuery = "",
  pagination,
}: ActorsPageClientProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState(initialQuery);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    router.push(trimmed ? `/dien-vien?q=${encodeURIComponent(trimmed)}` : "/dien-vien");
  };

  const filteredActors =
    searchQuery.trim() === initialQuery.trim()
      ? actors
      : actors.filter((a) =>
          a.name.toLowerCase().includes(searchQuery.toLowerCase())
        );

  return (
    <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-6 mb-8">
        <div>
          <h1 className="text-2xl font-black text-white uppercase tracking-wider bg-gradient-to-r from-orange-500 to-amber-400 bg-clip-text text-transparent">
            Danh sách diễn viên
          </h1>
          <p className="text-gray-400 text-xs mt-1">
            Danh sách các diễn viên, người mẫu cosplay nổi tiếng
          </p>
        </div>

        {/* Search Box */}
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-80">
          <input
            type="text"
            placeholder="Tìm kiếm diễn viên (Enter)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#131520] border border-white/5 rounded-full py-2 pl-4 pr-10 text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:border-orange-500 transition-colors"
          />
          <button
            type="submit"
            aria-label="Tìm diễn viên"
            className="absolute right-3.5 top-2.5 text-gray-500 hover:text-orange-400"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Grid List */}
      {filteredActors.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6">
          {filteredActors.map((a) => (
            <div
              key={a.id}
              className="group bg-[#131520]/40 border border-white/5 hover:border-orange-500/30 rounded-2xl p-3 flex flex-col items-center text-center shadow-lg transition-all duration-300 hover:shadow-orange-500/5 hover:-translate-y-1"
            >
              {/* Profile Image */}
              <div className="relative w-full aspect-square rounded-xl overflow-hidden mb-3 bg-[#0d0e15] border border-white/5 flex items-center justify-center">
                {a.imgUrl ? (
                  <Image
                    src={getBunnyImageUrl(a.imgUrl, "thumb")}
                    alt={a.name}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                    sizes="(max-width: 768px) 50vw, 15vw"
                  />
                ) : (
                  <User className="w-12 h-12 text-gray-700" />
                )}
              </div>

              {/* Name */}
              <h3 className="text-xs font-bold text-gray-200 group-hover:text-orange-500 transition-colors line-clamp-1">
                {a.name}
              </h3>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 bg-[#131520]/20 rounded-2xl border border-white/5 text-center">
          <User className="w-16 h-16 text-gray-600 mb-4 stroke-1" />
          <h3 className="text-lg font-bold text-gray-300 mb-1">
            Không tìm thấy diễn viên nào
          </h3>
          <p className="text-gray-500 text-xs">
            Thử tìm kiếm với tên hoặc từ khoá khác.
          </p>
        </div>
      )}

      {pagination && (
        <ServerPaginationBar
          basePath="/dien-vien"
          page={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.totalItems}
          pageSize={pagination.pageSize}
          itemLabel="diễn viên"
          queryParams={{ q: initialQuery || undefined }}
        />
      )}
    </main>
  );
}
