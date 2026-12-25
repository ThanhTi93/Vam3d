"use client";

import React, { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import { Flame, Award, Film, Tv, TrendingUp, Camera, Play, Clock, ArrowRight, Eye } from "lucide-react";
import MovieCard from "@/components/MovieCard";
import EpisodeCard from "@/components/EpisodeCard";
import RankingsSidebar from "@/components/RankingsSidebar";
import { HomeGallerySection, GalleryDetailModal } from "@/components/GalleryComponents";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { getBunnyImageUrl, formatRelativeTime, formatDuration, formatNumber, slugify } from "@/lib/utils";
import { Movie } from "@/types";
import { incrementGalleryViews } from "@/app/admin/actions";
import { useAuth } from "@/app/context/AuthContext";

interface HomeCatalogProps {
  movies: Movie[];
  initialSearchQuery?: string;
  searchResults?: Movie[];
  galleries: any[];
  latestGalleries?: any[];
  topViewedGalleries?: any[];
  latestEpisodes?: any[];
  mostViewedEpisodes?: any[];
}

function HomeSearchSync({
  onSync,
}: {
  onSync: (q: string, genre: string) => void;
}) {
  const searchParams = useSearchParams();
  useEffect(() => {
    const q = searchParams?.get("q") || "";
    const genre = searchParams?.get("genre") || "Tất cả";
    onSync(q, genre);
  }, [searchParams, onSync]);
  return null;
}

function HomeCatalogContent({ 
  movies, 
  initialSearchQuery = "",
  searchResults,
  galleries, 
  latestGalleries,
  topViewedGalleries,
  latestEpisodes = [], 
  mostViewedEpisodes = [] 
}: HomeCatalogProps) {
  const router = useRouter();
  const { freeVipMode } = useAuth();
  const [selectedGenre, setSelectedGenre] = useState<string>("Tất cả");
  const [searchQuery, setSearchQuery] = useState<string>(initialSearchQuery);
  const [liveSearchResults, setLiveSearchResults] = useState<Movie[] | null>(
    searchResults ?? null,
  );
  const [selectedGallery, setSelectedGallery] = useState<any | null>(null);

  const handleSelectGallery = (g: any) => {
    if (g && (g.slug || g.id)) {
      router.push(`/gallery/${g.slug || g.id}`);
    }
  };

  const handleSearchSync = React.useCallback((q: string, genre: string) => {
    setSearchQuery(q);
    setSelectedGenre(genre || "Tất cả");
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setLiveSearchResults(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : { items: [] }))
        .then((data) => {
          if (Array.isArray(data?.items)) {
            setLiveSearchResults(data.items);
          }
        })
        .catch(() => {});
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const handleSelectGenre = (genre: string) => {
    setSelectedGenre(genre);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (genre !== "Tất cả") {
        params.set("genre", genre);
      } else {
        params.delete("genre");
      }
      window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
    }
  };

  const getFilteredMoviesList = () => {
    if (searchQuery.trim() && liveSearchResults) {
      return liveSearchResults;
    }

    let list = movies;

    if (selectedGenre !== "Tất cả") {
      list = list.filter((m) => m.genres && m.genres.includes(selectedGenre));
    }

    if (searchQuery.trim()) {
      const rawQuery = searchQuery.toLowerCase().trim();
      const slugQuery = slugify(searchQuery);
      list = list.filter(
        (m) =>
          m.title.toLowerCase().includes(rawQuery) ||
          (m.originalTitle && m.originalTitle.toLowerCase().includes(rawQuery)) ||
          slugify(m.title).includes(slugQuery) ||
          (m.originalTitle && slugify(m.originalTitle).includes(slugQuery))
      );
    }

    return list;
  };

  const filteredMovies = getFilteredMoviesList();
  const isFiltering = searchQuery.trim() !== "" || selectedGenre !== "Tất cả";

  return (
    <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-8">
      <Suspense fallback={null}>
        <HomeSearchSync onSync={handleSearchSync} />
      </Suspense>
      <h1 className="sr-only">Vam3D – Xem Phim Hoạt Hình 3D & Anime Vietsub Thuyết Minh HD</h1>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Left column: Movie Catalog or Sections */}
        <div className="lg:col-span-3 space-y-10">
          {isFiltering ? (
            /* Filtering / Search active view */
            <div>
              <div className="flex items-center justify-between border-b border-white/5 pb-3 mb-6">
                <h2 className="text-xl font-bold flex items-center gap-2 text-white uppercase tracking-wider">
                  <Film className="w-5 h-5 text-orange-500" />
                  {searchQuery.trim() ? `Kết quả tìm kiếm: "${searchQuery}"` : `Thể loại: ${selectedGenre}`}
                </h2>
                <span className="text-gray-400 text-xs font-semibold bg-[#131520] border border-white/5 px-2.5 py-1 rounded">
                  {filteredMovies.length} phim
                </span>
              </div>

              {filteredMovies.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {filteredMovies.map((movie, index) => (
                    <MovieCard key={movie.id} movie={movie} priority={index < 5} />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 bg-[#131520]/50 rounded-xl border border-white/5 text-center px-4">
                  <Film className="w-16 h-16 text-gray-600 mb-4 stroke-1" />
                  <h3 className="text-lg font-bold text-gray-300 mb-1">
                    Không tìm thấy phim nào
                  </h3>
                  <p className="text-gray-500 text-xs max-w-sm">
                    Vui lòng thử bộ lọc hoặc từ khóa khác.
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* Standard Homepage Sections */
            <>
              {/* Latest Episodes */}
              {latestEpisodes.length > 0 && (
                <LatestEpisodesSection
                  title={
                    <span className="flex items-center gap-2">
                      <span>Tập Phim Mới Nhất</span>
                      <span className="bg-gradient-to-tr from-red-600 via-orange-500 to-amber-400 text-white text-[9px] px-1.5 py-0.5 rounded font-black tracking-wider uppercase animate-pulse shadow-md shadow-orange-500/20 normal-case">
                        New
                      </span>
                    </span>
                  }
                  episodes={latestEpisodes}
                  showViews={true}
                  viewAllHref="/tap-phim?sort=newest"
                  isPrioritySection={true}
                />
              )}

              {/* Most Viewed Episodes */}
              {mostViewedEpisodes.length > 0 && (
                <LatestEpisodesSection
                  title="Tập Phim Xem Nhiều Nhất"
                  episodes={mostViewedEpisodes}
                  showViews={true}
                  viewAllHref="/tap-phim?sort=views"
                />
              )}

              {/* Newest AI Galleries Section */}
              {(latestGalleries && latestGalleries.length > 0
                ? latestGalleries
                : galleries
              ).length > 0 && (
                <HomeGallerySection
                  title={
                    <span className="flex items-center gap-2">
                      <span>Bộ Sưu Tập AI Mới Nhất</span>
                      <span className="bg-gradient-to-tr from-red-600 via-orange-500 to-amber-400 text-white text-[9px] px-1.5 py-0.5 rounded font-black tracking-wider uppercase animate-pulse shadow-md shadow-orange-500/20 normal-case">
                        New
                      </span>
                    </span>
                  }
                  galleries={
                    latestGalleries && latestGalleries.length > 0
                      ? latestGalleries.slice(0, 6)
                      : [...galleries].sort((a, b) => b.id - a.id).slice(0, 6)
                  }
                  onViewAll={() => router.push("/gallery")}
                  onSelectGallery={handleSelectGallery}
                />
              )}

              {/* AI Galleries Section */}
              {(topViewedGalleries && topViewedGalleries.length > 0
                ? topViewedGalleries
                : galleries
              ).length > 0 && (
                <HomeGallerySection
                  title="Bộ Sưu Tập AI Xem Nhiều Nhất"
                  galleries={
                    topViewedGalleries && topViewedGalleries.length > 0
                      ? topViewedGalleries.slice(0, 6)
                      : [...galleries].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 6)
                  }
                  onViewAll={() => router.push("/gallery")}
                  onSelectGallery={handleSelectGallery}
                />
              )}

              {/* Compact SEO Introduction Block */}
              <section aria-label="Giới thiệu Vam3D" className="bg-[#131520]/70 border border-white/5 rounded-2xl p-5 sm:p-6 space-y-2.5">
                <h2 className="text-sm sm:text-base font-bold text-gray-200 tracking-wide">
                  Vam3D – Kho Phim Hoạt Hình 3D, Anime Vietsub &amp; Bộ Sưu Tập AI 4K
                </h2>
                <p className="text-xs sm:text-sm text-gray-400 leading-relaxed">
                  Chào mừng bạn đến với <strong className="text-gray-200">Vam3D</strong> (<strong className="text-gray-200">Vam 3D</strong>) – nền tảng xem phim hoạt hình 3D, anime Vietsub, thuyết minh Full HD và kho{" "}
                  <Link href="/gallery" prefetch={false} className="text-orange-400 hover:text-orange-300 underline underline-offset-2 transition-colors">
                    Bộ Sưu Tập Ảnh AI 4K
                  </Link>{" "}
                  chất lượng cao. Hệ thống cập nhật liên tục các tập phim mới nhất thuộc nhiều thể loại nổi bật như{" "}
                  <Link href="/hoat-hinh-3d" prefetch={false} className="text-orange-400 hover:text-orange-300 underline underline-offset-2 transition-colors">
                    Hoạt Hình 3D
                  </Link>
                  ,{" "}
                  <Link href="/hentai-3d" prefetch={false} className="text-orange-400 hover:text-orange-300 underline underline-offset-2 transition-colors">
                    Hentai 3D
                  </Link>
                  ,{" "}
                  <Link href="/sex-ai" prefetch={false} className="text-orange-400 hover:text-orange-300 underline underline-offset-2 transition-colors">
                    Sex AI
                  </Link>{" "}
                  và{" "}
                  <Link href="/hoat-hinh-3d-trung-quoc" prefetch={false} className="text-orange-400 hover:text-orange-300 underline underline-offset-2 transition-colors">
                    Hoạt Hình Trung Quốc
                  </Link>{" "}
                  với tốc độ tải mượt mà trên cả điện thoại lẫn máy tính.
                </p>
              </section>
            </>
          )}
        </div>

        {/* Right column: Rankings Sidebar */}
        <div>
          <RankingsSidebar movies={movies} />
        </div>
      </div>

      <GalleryDetailModal
        gallery={selectedGallery}
        onClose={() => setSelectedGallery(null)}
      />
    </main>
  );
}

function LatestEpisodesSection({ 
  episodes, 
  title, 
  showViews = false,
  viewAllHref,
  isPrioritySection = false,
}: { 
  episodes: any[]; 
  title: React.ReactNode; 
  showViews?: boolean;
  viewAllHref?: string;
  isPrioritySection?: boolean;
}) {
  const { freeVipMode } = useAuth();
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <h2 className="text-sm md:text-lg font-extrabold tracking-widest text-white uppercase flex items-center gap-2">
          <Play className="w-4 h-4 md:w-5 md:h-5 text-orange-500 fill-orange-500/20" />
          {title}
        </h2>
        {viewAllHref && (
          <Link
            href={viewAllHref}
            className="text-xs font-bold text-gray-400 hover:text-orange-400 flex items-center gap-1 transition-colors group"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        )}
      </div>
      <div className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 ${isPrioritySection ? "" : "animate-in fade-in duration-300"}`}>
        {episodes.map((ep, index) => {
          const movieSlug = ep.movie?.slug || ep.idMovie || ep.movie?.id;
          const epSlug = ep.slug || (ep.name ? slugify(ep.name) : ep.id);
          const playUrl = `/movie/${movieSlug}?ep=${epSlug}`;
          const displayImage = ep.mobileBanner || ep.banner || ep.movie?.mobileImgUrl || ep.movie?.imgUrl || ep.movie?.bannerUrl || "";

          return (
            <EpisodeCard
              key={ep.id}
              href={playUrl}
              title={ep.name || `Tập ${ep.id}`}
              movieName={ep.movie?.name || "Phim"}
              imageUrl={displayImage}
              views={ep.views || 0}
              duration={ep.duration || 0}
              createdAt={ep.createdAt}
              plan={ep.plan}
              freeVipMode={freeVipMode}
              showViews={showViews}
              priority={isPrioritySection && index < 4}
            />
          );
        })}
      </div>
    </div>
  );
}

export default HomeCatalogContent;
