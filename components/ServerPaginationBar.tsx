"use client";

import React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface ServerPaginationBarProps {
  basePath: string;
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  itemLabel?: string;
  queryParams?: Record<string, string | undefined>;
}

export default function ServerPaginationBar({
  basePath,
  page,
  totalPages,
  totalItems,
  pageSize,
  itemLabel = "mục",
  queryParams = {},
}: ServerPaginationBarProps) {
  if (totalPages <= 1) return null;

  const buildHref = (targetPage: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(queryParams)) {
      if (v && v.trim()) params.set(k, v.trim());
    }
    if (targetPage > 1) {
      params.set("page", String(targetPage));
    }
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const startIndex = (page - 1) * pageSize;
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
    .reduce<(number | string)[]>((acc, p, idx, arr) => {
      if (idx > 0 && p - arr[idx - 1] > 1) acc.push("...");
      acc.push(p);
      return acc;
    }, []);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-8 mt-8 border-t border-white/10">
      <div className="text-xs text-gray-400">
        Hiển thị <strong className="text-white font-mono">{startIndex + 1}</strong> –{" "}
        <strong className="text-white font-mono">
          {Math.min(startIndex + pageSize, totalItems)}
        </strong>{" "}
        / <strong className="text-orange-400 font-mono">{totalItems}</strong> {itemLabel}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        {page > 1 ? (
          <Link
            href={buildHref(page - 1)}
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
        )}

        <div className="flex items-center gap-1">
          {pageNumbers.map((item, idx) => {
            if (typeof item === "string") {
              return (
                <span key={`dots-${idx}`} className="px-2 text-xs text-gray-500">
                  ...
                </span>
              );
            }
            const isActive = item === page;
            return (
              <Link
                key={item}
                href={buildHref(item)}
                prefetch={false}
                aria-current={isActive ? "page" : undefined}
                className={`min-w-[40px] h-10 px-2 rounded-lg text-xs font-bold transition-all inline-flex items-center justify-center ${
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

        {page < totalPages ? (
          <Link
            href={buildHref(page + 1)}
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
        )}
      </div>
    </div>
  );
}
