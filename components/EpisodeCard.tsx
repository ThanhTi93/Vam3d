"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Play, Clock, Eye } from "lucide-react";
import {
  getBunnyImageUrl,
  formatRelativeTime,
  formatDuration,
  formatNumber,
} from "@/lib/utils";

export interface EpisodeCardProps {
  href: string;
  title: string;
  movieName: string;
  imageUrl?: string | null;
  views?: number;
  duration?: number;
  createdAt?: string | Date | null;
  plan?: { name?: string | null; level?: number | null } | null;
  freeVipMode?: boolean;
  showViews?: boolean;
  priority?: boolean;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  tags?: { id: number | string; name: string }[];
}

export default function EpisodeCard({
  href,
  title,
  movieName,
  imageUrl,
  views = 0,
  duration = 0,
  createdAt,
  plan,
  freeVipMode = false,
  showViews = true,
  priority = false,
  onClick,
  tags,
}: EpisodeCardProps) {
  return (
    <Link
      href={href}
      prefetch={false}
      onClick={onClick}
      className="group bg-[#131520] border border-white/5 rounded-xl overflow-hidden flex flex-col hover:border-orange-500/30 transition-all duration-300 shadow-md shadow-black/40 h-full cursor-pointer"
    >
      <div className="relative aspect-video w-full bg-[#090a0f] overflow-hidden flex-shrink-0">
        {imageUrl ? (
          <Image
            src={getBunnyImageUrl(imageUrl, "thumb")}
            alt={`${movieName} - ${title}`}
            fill
            priority={priority}
            fetchPriority={priority ? "high" : undefined}
            className="object-cover group-hover:scale-105 transition-transform duration-500"
            sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 25vw"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-700">
            <Play className="w-6 h-6" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent z-10" />

        {/* VIP Plan Badge (only when not free) */}
        {!freeVipMode && plan && (plan.level ?? 0) > 0 && (
          <div className="absolute top-2 right-2 z-20 max-w-[45%]">
            <span className="bg-amber-500 text-white font-extrabold text-[8px] px-1.5 py-0.5 rounded-sm shadow-md truncate block w-full text-center select-none">
              {plan.name || "VIP"}
            </span>
          </div>
        )}

        {/* Bottom overlay: Views (left) & Duration (right) */}
        {(showViews || duration > 0) && (
          <div className="absolute bottom-1.5 left-1.5 right-1.5 z-20 flex items-center justify-between gap-1 pointer-events-none">
            {showViews ? (
              <span className="inline-flex items-center gap-1 bg-black/70 backdrop-blur-sm text-gray-100 text-[10px] font-semibold px-1.5 py-0.5 rounded-md border border-white/10 shadow-sm">
                <Eye className="w-3 h-3 text-orange-400 shrink-0" />
                <span>{formatNumber(views)}</span>
              </span>
            ) : (
              <span />
            )}
            {duration > 0 && (
              <span className="inline-flex items-center gap-1 bg-black/75 backdrop-blur-sm text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-md border border-white/10 shadow-sm">
                <Clock className="w-2.5 h-2.5 text-orange-400 shrink-0" />
                <span>{formatDuration(duration)}</span>
              </span>
            )}
          </div>
        )}

        {/* Center Play hover overlay */}
        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-15">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-orange-600 to-amber-500 flex items-center justify-center text-white shadow-lg scale-75 group-hover:scale-100 transition-transform duration-300">
            <Play className="w-4 h-4 fill-white ml-0.5" />
          </div>
        </div>
      </div>

      <div className="p-2.5 flex-grow flex flex-col justify-between gap-1.5">
        <div className="min-w-0">
          <h3 className="text-xs font-bold text-gray-100 line-clamp-1 group-hover:text-orange-400 transition-colors">
            {title}
          </h3>
          <div className="text-[10px] text-gray-400 font-medium mt-1.5 line-clamp-1 flex items-center gap-1.5">
            <span
              className="text-gray-300 bg-white/5 border border-white/10 px-1.5 py-0.5 rounded-sm text-[9px] max-w-[120px] truncate shrink-0"
              title={movieName}
            >
              {movieName}
            </span>
            <span>•</span>
            <span className="truncate" suppressHydrationWarning>
              {formatRelativeTime(createdAt)}
            </span>
          </div>
        </div>

        {tags && tags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1 border-t border-white/5">
            {tags.slice(0, 2).map((tag) => (
              <span
                key={tag.id}
                className="text-[9px] text-gray-400 bg-white/5 px-1.5 py-0.5 rounded"
              >
                {tag.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}
