"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  Film, 
  Sparkles, 
  ChevronDown, 
  ChevronUp, 
  ChevronLeft,
  ChevronRight,
  Layers, 
  CheckCircle2, 
  Search, 
  HelpCircle, 
  Tv, 
  Flame,
  Clapperboard,
  Play,
  ArrowRight
} from "lucide-react";
import MovieCard from "@/components/MovieCard";
import EpisodeCard from "@/components/EpisodeCard";
import RankingsSidebar from "@/components/RankingsSidebar";
import AdGalleryNativeBanner from "@/components/AdGalleryNativeBanner";
import { useAuth } from "@/app/context/AuthContext";
import { Movie } from "@/types";
import {
  DEFAULT_CATEGORIES,
  IMAGE_CATEGORY_SLUGS,
  PRIMARY_NAV_CATEGORY_SLUGS,
  CategoryFAQ,
} from "@/lib/categories";
import { slugify } from "@/lib/utils";

interface CategoryCatalogProps {
  categoryTitle: string;
  categorySlug?: string;
  categoryDescription?: string;
  categoryLongDescription?: string;
  categoryHighlights?: string[];
  categoryFaqs?: CategoryFAQ[];
  movies: Movie[];
  allMovies: Movie[];
  latestEpisodes?: any[];
  serverPagination?: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  allCategories?: { id: number; name: string; slug: string }[];
}

export default function CategoryCatalog({
  categoryTitle,
  categorySlug = "",
  categoryDescription,
  categoryLongDescription,
  categoryHighlights = [],
  categoryFaqs = [],
  movies,
  allMovies,
  latestEpisodes = [],
  serverPagination,
  allCategories,
}: CategoryCatalogProps) {
  const { freeVipMode } = useAuth();
  const [selectedGenre, setSelectedGenre] = useState<string>("Tất cả");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  const availableCategories = React.useMemo(() => {
    const raw =
      allCategories && allCategories.length > 0
        ? allCategories
        : DEFAULT_CATEGORIES;
    const priorityMap = new Map<string, number>(
      PRIMARY_NAV_CATEGORY_SLUGS.map((s, idx) => [s, idx]),
    );
    return [...raw].sort((a, b) => {
      const sa = (a.slug || slugify(a.name)).toLowerCase();
      const sb = (b.slug || slugify(b.name)).toLowerCase();
      const pa = priorityMap.has(sa) ? priorityMap.get(sa)! : 999;
      const pb = priorityMap.has(sb) ? priorityMap.get(sb)! : 999;
      return pa - pb;
    });
  }, [allCategories]);

  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 16;

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const qParam = params.get("q") || "";
      const genreParam = params.get("genre");
      const pageParam = parseInt(params.get("page") || "1", 10);
      if (qParam) setSearchQuery(qParam);
      if (genreParam) setSelectedGenre(genreParam);
      if (!isNaN(pageParam) && pageParam > 1) setCurrentPage(pageParam);
    }
  }, []);

  const hasMountedRef = React.useRef(false);

  // Reset to page 1 on filter or search change (skip initial mount so ?page=N is preserved)
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    setCurrentPage(1);
  }, [searchQuery, selectedGenre, categorySlug]);

  const getFilteredMovies = () => {
    let list = movies;

    // Filter by genre
    if (selectedGenre !== "Tất cả") {
      list = list.filter((m) =>
        m.genres && m.genres.some((g: string) => g.toLowerCase() === selectedGenre.toLowerCase())
      );
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      list = list.filter(
        (m) =>
          m.title.toLowerCase().includes(query) ||
          (m.originalTitle && m.originalTitle.toLowerCase().includes(query))
      );
    }

    return list;
  };

  const filteredMovies = getFilteredMovies();
  const isServerPaged =
    Boolean(serverPagination) &&
    selectedGenre === "Tất cả" &&
    !searchQuery.trim();
  const effectivePageSize = isServerPaged
    ? serverPagination!.pageSize
    : pageSize;
  const totalItems = isServerPaged
    ? serverPagination!.totalItems
    : filteredMovies.length;
  const totalPages = isServerPaged
    ? Math.max(1, serverPagination!.totalPages)
    : Math.max(1, Math.ceil(totalItems / effectivePageSize));
  const safeCurrentPage = isServerPaged
    ? Math.min(serverPagination!.page, totalPages)
    : Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * effectivePageSize;
  const paginatedMovies = isServerPaged
    ? filteredMovies
    : filteredMovies.slice(startIndex, startIndex + effectivePageSize);
  const currentSlugClean = (categorySlug || slugify(categoryTitle)).toLowerCase();

  return (
    <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6 space-y-8">
      {/* ─── SEO HERO HEADER / CATEGORY DESCRIPTION CARD ─── */}
      <header className="relative bg-gradient-to-b from-[#161826] to-[#0f1019] border border-white/10 rounded-2xl sm:rounded-3xl p-5 sm:p-7 md:p-8 overflow-hidden shadow-2xl">
        {/* Background glow effects */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-orange-500/15 via-amber-500/5 to-transparent blur-3xl pointer-events-none -z-0" />
        <div className="absolute bottom-0 left-10 w-72 h-72 bg-red-500/10 blur-3xl pointer-events-none -z-0" />

        <div className="relative z-10 space-y-4 sm:space-y-5">
          {/* Badges & Meta */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="inline-flex items-center gap-1.5 bg-gradient-to-r from-orange-600 to-amber-500 text-white text-[11px] sm:text-xs font-black uppercase px-3 py-1 rounded-full shadow-md shadow-orange-500/20 tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              Thể Loại Tuyển Chọn
            </span>

            <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-gray-300 bg-white/5 border border-white/10 px-3 py-1 rounded-full">
              <Film className="w-3 h-3 text-orange-400" />
              {movies.length} bộ phim
            </span>

            <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
              <CheckCircle2 className="w-3 h-3" />
              Cập nhật Full HD / 4K
            </span>
          </div>

          {/* Main H1 Title */}
          <div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight leading-tight flex items-center gap-3">
              <span className="bg-gradient-to-r from-white via-gray-100 to-gray-300 bg-clip-text text-transparent">
                Phim {categoryTitle} Vietsub Mới Nhất
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-orange-400/90 font-medium mt-1">
              Tuyển tập phim 3D thể loại {categoryTitle} chuẩn HD, vietsub mượt mà và cập nhật nhanh nhất tại Vam3D
            </p>
          </div>

          {/* Category Description (fully visible SSR for mobile-first SEO) */}
          {categoryDescription && (
            <div className="bg-[#0b0c13]/70 backdrop-blur-md rounded-xl p-4 sm:p-5 border border-white/5 space-y-2.5">
              <div className="text-gray-300 text-xs sm:text-sm leading-relaxed space-y-2.5">
                <p>{categoryDescription}</p>
                {categoryLongDescription && (
                  <p className="text-gray-400 border-t border-white/5 pt-2.5">
                    {categoryLongDescription}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Feature Highlights Pills */}
          {categoryHighlights && categoryHighlights.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {categoryHighlights.map((hl, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-gray-300 bg-white/5 border border-white/10 px-3 py-1 rounded-lg"
                >
                  <CheckCircle2 className="w-3 h-3 text-orange-400 shrink-0" />
                  {hl}
                </span>
              ))}
            </div>
          )}

          {/* Hub & Spoke Cross-Links (Image <-> Gallery / Movie AI Pillars) */}
          {IMAGE_CATEGORY_SLUGS.has(currentSlugClean) ? (
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Link
                href="/gallery"
                prefetch={false}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 px-3.5 py-2 rounded-xl shadow-md shadow-orange-500/20 transition-all"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Khám phá Kho Bộ Sưu Tập Ảnh AI 4K →
              </Link>
              <Link
                href="/sex-ai"
                prefetch={false}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-300 bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 rounded-xl transition-all"
              >
                Xem Phim Sex AI 3D →
              </Link>
            </div>
          ) : (
            (currentSlugClean === "sex-ai" ||
              currentSlugClean === "ai" ||
              currentSlugClean === "sex-3d") && (
              <div className="flex flex-wrap items-center gap-2 pt-2 text-xs">
                <span className="text-gray-400 font-medium">Cụm liên quan:</span>
                {currentSlugClean !== "sex-ai" && (
                  <Link
                    href="/sex-ai"
                    prefetch={false}
                    className="text-orange-400 hover:text-orange-300 bg-white/5 border border-white/10 px-2.5 py-1 rounded-lg font-semibold"
                  >
                    Phim Sex AI 3D
                  </Link>
                )}
                <Link
                  href="/anh-sex-ai"
                  prefetch={false}
                  className="text-orange-400 hover:text-orange-300 bg-white/5 border border-white/10 px-2.5 py-1 rounded-lg font-semibold"
                >
                  Ảnh Sex AI 4K
                </Link>
                <Link
                  href="/gallery"
                  prefetch={false}
                  className="text-orange-400 hover:text-orange-300 bg-white/5 border border-white/10 px-2.5 py-1 rounded-lg font-semibold"
                >
                  Kho Bộ Sưu Tập AI
                </Link>
                <Link
                  href="/hoat-hinh-3d-trung-quoc"
                  prefetch={false}
                  className="text-orange-400 hover:text-orange-300 bg-white/5 border border-white/10 px-2.5 py-1 rounded-lg font-semibold"
                >
                  Hoạt Hình 3D Trung Quốc
                </Link>
              </div>
            )
          )}
        </div>
      </header>

      {/* ─── CRAWLABLE CATEGORY NAVIGATION / PILL LINKS (SEO BOOST) ─── */}
      <section aria-label="Danh mục thể loại phim" className="space-y-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-white/10">
          <span className="text-gray-400 text-xs sm:text-sm font-bold whitespace-nowrap mr-1 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-orange-500" />
            Thể loại:
          </span>

          {/* All link */}
          <Link
            href="/phim-hot"
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide border whitespace-nowrap transition-all duration-200 ${
              categorySlug === "phim-hot" || categorySlug === ""
                ? "bg-gradient-to-r from-orange-600 to-amber-500 text-white border-transparent shadow-md shadow-orange-500/20"
                : "bg-[#131520] hover:bg-[#1f2235] text-gray-300 hover:text-white border-white/10"
            }`}
          >
            Tất cả phim
          </Link>

          {/* Direct Category Links for Search Engine Bot Discovery */}
          {availableCategories.map((cat) => {
            const catSlug = cat.slug || slugify(cat.name);
            const isActive = currentSlugClean === catSlug.toLowerCase() || currentSlugClean === slugify(cat.name).toLowerCase();

            return (
              <Link
                key={cat.id || cat.slug || cat.name}
                href={`/${encodeURIComponent(catSlug)}`}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide border whitespace-nowrap transition-all duration-200 ${
                  isActive
                    ? "bg-gradient-to-r from-orange-600 to-amber-500 text-white border-transparent shadow-md shadow-orange-500/20 ring-1 ring-orange-400/40"
                    : "bg-[#131520] hover:bg-[#1f2235] text-gray-300 hover:text-white border-white/5 hover:border-white/15"
                }`}
              >
                {cat.name}
              </Link>
            );
          })}
        </div>
      </section>

      {/* ─── MAIN CONTENT GRID (MOVIES + SIDEBAR) ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Left column: Movies Grid */}
        <section className="lg:col-span-3 space-y-6">
          {/* Section Heading & Search Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2 text-white uppercase tracking-wider">
              <Clapperboard className="w-5 h-5 text-orange-500" />
              {searchQuery.trim() ? `Kết quả tìm kiếm: "${searchQuery}"` : `Tuyển Tập Phim ${categoryTitle}`}
            </h2>

            <div className="flex items-center gap-2">
              <span className="text-gray-400 text-xs font-semibold bg-[#131520] border border-white/10 px-3 py-1.5 rounded-lg whitespace-nowrap">
                {totalItems} phim sẵn sàng
              </span>
            </div>
          </div>

          {/* Movies List */}
          {filteredMovies.length > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {paginatedMovies.map((movie, index) => (
                  <MovieCard key={movie.id} movie={movie} priority={index < 5} />
                ))}
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-white/10">
                  <div className="text-xs text-gray-400">
                    Hiển thị <strong className="text-white font-mono">{startIndex + 1}</strong> – <strong className="text-white font-mono">{Math.min(startIndex + effectivePageSize, totalItems)}</strong> / <strong className="text-orange-400 font-mono">{totalItems}</strong> phim
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {isServerPaged ? (
                      safeCurrentPage > 1 ? (
                        <Link
                          href={
                            safeCurrentPage - 1 === 1
                              ? `/${encodeURIComponent(currentSlugClean)}`
                              : `/${encodeURIComponent(currentSlugClean)}?page=${safeCurrentPage - 1}`
                          }
                          prefetch={false}
                          className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold bg-[#131520] border border-white/10 text-gray-300 hover:text-white hover:border-orange-500/50 transition-all"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Trước</span>
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold bg-[#131520] border border-white/10 text-gray-300 opacity-40 cursor-not-allowed">
                          <ChevronLeft className="w-4 h-4" />
                          <span>Trước</span>
                        </span>
                      )
                    ) : (
                      <button
                        onClick={() => {
                          const newPage = Math.max(1, safeCurrentPage - 1);
                          setCurrentPage(newPage);
                          window.scrollTo({ top: 250, behavior: "smooth" });
                        }}
                        disabled={safeCurrentPage === 1}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#131520] border border-white/10 text-gray-300 hover:text-white hover:border-orange-500/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Trước</span>
                      </button>
                    )}

                    <div className="flex items-center gap-1">
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter((p) => {
                          return (
                            p === 1 ||
                            p === totalPages ||
                            Math.abs(p - safeCurrentPage) <= 1
                          );
                        })
                        .reduce<(number | string)[]>((acc, p, idx, arr) => {
                          if (idx > 0 && typeof arr[idx - 1] === "number" && (p as number) - (arr[idx - 1] as number) > 1) {
                            acc.push("...");
                          }
                          acc.push(p);
                          return acc;
                        }, [])
                        .map((item, idx) => {
                          if (typeof item === "string") {
                            return (
                              <span key={`dots-${idx}`} className="px-2 text-xs text-gray-500">
                                ...
                              </span>
                            );
                          }
                          const isActive = item === safeCurrentPage;
                          const pageHref = item === 1
                            ? `/${encodeURIComponent(currentSlugClean)}`
                            : `/${encodeURIComponent(currentSlugClean)}?page=${item}`;
                          return (
                            <Link
                              key={item}
                              href={pageHref}
                              prefetch={false}
                              onClick={(e) => {
                                if (!isServerPaged) {
                                  e.preventDefault();
                                  setCurrentPage(item);
                                  if (typeof window !== "undefined") {
                                    window.history.replaceState(null, "", pageHref);
                                    window.scrollTo({ top: 250, behavior: "smooth" });
                                  }
                                }
                              }}
                              aria-current={isActive ? "page" : undefined}
                              className={`min-w-[40px] h-10 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center justify-center ${
                                isActive
                                  ? "bg-gradient-to-r from-orange-600 to-amber-500 text-white shadow-md shadow-orange-500/20"
                                  : "bg-[#131520] border border-white/10 text-gray-400 hover:text-white hover:border-white/20"
                              }`}
                            >
                              {item}
                            </Link>
                          );
                        })}
                    </div>

                    {isServerPaged ? (
                      safeCurrentPage < totalPages ? (
                        <Link
                          href={`/${encodeURIComponent(currentSlugClean)}?page=${safeCurrentPage + 1}`}
                          prefetch={false}
                          className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold bg-[#131520] border border-white/10 text-gray-300 hover:text-white hover:border-orange-500/50 transition-all"
                        >
                          <span>Sau</span>
                          <ChevronRight className="w-4 h-4" />
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold bg-[#131520] border border-white/10 text-gray-300 opacity-40 cursor-not-allowed">
                          <span>Sau</span>
                          <ChevronRight className="w-4 h-4" />
                        </span>
                      )
                    ) : (
                      <button
                        onClick={() => {
                          const newPage = Math.min(totalPages, safeCurrentPage + 1);
                          setCurrentPage(newPage);
                          window.scrollTo({ top: 250, behavior: "smooth" });
                        }}
                        disabled={safeCurrentPage === totalPages}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#131520] border border-white/10 text-gray-300 hover:text-white hover:border-orange-500/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                      >
                        <span>Sau</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 bg-[#131520]/60 rounded-2xl border border-white/10 text-center px-4 space-y-3">
              <Film className="w-16 h-16 text-gray-600 stroke-1" />
              <h3 className="text-lg font-bold text-gray-200">
                Không tìm thấy phim nào phù hợp
              </h3>
              <p className="text-gray-400 text-xs max-w-md">
                Hiện tại danh mục này chưa có phim tương ứng hoặc từ khóa tìm kiếm chưa chính xác. Vui lòng thử lại với thể loại khác.
              </p>
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="px-4 py-1.5 bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold rounded-lg transition-colors"
                >
                  Xóa từ khóa tìm kiếm
                </button>
              )}
            </div>
          )}

          {/* ─── LATEST EPISODES IN THIS CATEGORY (FRESHNESS & ENGAGEMENT) ─── */}
          {latestEpisodes && latestEpisodes.length > 0 && (
            <section className="mt-10 pt-8 border-t border-white/10 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm sm:text-lg font-extrabold tracking-wider text-white uppercase flex items-center gap-2">
                  <Play className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500 fill-orange-500/20" />
                  <span>Tập Phim {categoryTitle} Mới Nhất</span>
                </h2>
                <Link
                  href="/tap-phim?sort=newest"
                  prefetch={false}
                  className="text-xs font-bold text-gray-400 hover:text-orange-400 flex items-center gap-1 transition-colors group whitespace-nowrap"
                >
                  <span>Xem tất cả</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {latestEpisodes.map((ep: any) => {
                  const movieSlug = ep.movie?.slug || ep.idMovie || ep.movie?.id;
                  const epSlug = ep.slug || (ep.name ? slugify(ep.name) : ep.id);
                  const playUrl = `/movie/${movieSlug}?ep=${epSlug}`;
                  const displayImage = ep.banner || ep.movie?.imgUrl || "";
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
                    />
                  );
                })}
              </div>
            </section>
          )}

          {/* ─── SEO FAQ & DETAILED INFORMATIONAL SECTION ─── */}
          {categoryFaqs && categoryFaqs.length > 0 && (
            <section className="mt-12 pt-8 border-t border-white/10 space-y-6">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-orange-500" />
                <h2 className="text-lg sm:text-xl font-bold text-white tracking-wide">
                  Câu Hỏi Thường Gặp Về Thể Loại Phim {categoryTitle}
                </h2>
              </div>

              <div className="space-y-3">
                {categoryFaqs.map((faq, index) => {
                  const isOpen = openFaqIndex === index;
                  return (
                    <article
                      key={index}
                      className="bg-[#131520] border border-white/5 rounded-xl overflow-hidden transition-all duration-200"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                        className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4 font-semibold text-sm sm:text-base text-gray-200 hover:text-orange-400 transition-colors cursor-pointer"
                        aria-expanded={isOpen}
                      >
                        <span>{faq.question}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-orange-500 transition-transform duration-200 shrink-0 ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      <div
                        className={`px-4 sm:px-5 pb-4 sm:pb-5 text-xs sm:text-sm text-gray-400 border-t border-white/5 pt-3 leading-relaxed ${
                          isOpen ? "block" : "hidden"
                        }`}
                      >
                        {faq.answer}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </section>

        {/* Right column: Rankings Sidebar */}
        <aside className="lg:col-span-1 space-y-6">
          <RankingsSidebar movies={allMovies} />
        </aside>
      </div>
    </main>
  );
}

