"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bell, Film, Sparkles, Send } from "lucide-react";
import { useWatchlist } from "@/app/context/watchlistContext";
import { getBunnyImageUrl, formatRelativeTime } from "@/lib/utils";
import type { NotificationItem } from "@/app/api/notifications/latest/route";

const LAST_SEEN_KEY = "__vam_notif_last_seen_v1";

export default function NotificationBell() {
  const { watchlist } = useWatchlist();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loaded, setLoaded] = useState(false);

  const telegramUrl = (
    process.env.NEXT_PUBLIC_TELEGRAM_CHANNEL_URL || ""
  ).trim();

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch("/api/notifications/latest");
        if (!res.ok) return;
        const json = (await res.json()) as { items?: NotificationItem[] };
        if (!active || !Array.isArray(json.items)) return;
        setItems(json.items);
        setLoaded(true);

        let lastSeenTs = 0;
        try {
          lastSeenTs = Number(localStorage.getItem(LAST_SEEN_KEY) || "0");
        } catch {
          lastSeenTs = 0;
        }
        const unread = json.items.filter(
          (it) => Date.parse(it.createdAt) > lastSeenTs,
        ).length;
        setUnreadCount(unread);
      } catch {
        // Non-fatal
      }
    };

    const timer = setTimeout(() => {
      void load();
    }, 600);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [open]);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && items.length > 0) {
      setUnreadCount(0);
      try {
        const newestTs = Math.max(
          Date.now(),
          ...items.map((it) => Date.parse(it.createdAt) || 0),
        );
        localStorage.setItem(LAST_SEEN_KEY, String(newestTs));
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={handleToggle}
        title="Thông báo tập mới"
        aria-label="Thông báo tập mới"
        className={`relative p-2.5 rounded-full bg-[#161925] hover:bg-orange-500/10 border transition-colors cursor-pointer ${
          open
            ? "text-orange-400 border-orange-500/40"
            : "text-gray-400 hover:text-white border-white/5"
        }`}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center border-2 border-[#090a0f]">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-50 w-80 sm:w-96 max-w-[calc(100vw-24px)] bg-[#131520] border border-white/10 rounded-2xl shadow-2xl shadow-black/80 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-orange-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                Cập Nhật Mới Nhất
              </span>
            </div>
            <Link
              href="/tap-phim?sort=newest"
              prefetch={false}
              onClick={() => setOpen(false)}
              className="text-[11px] font-semibold text-orange-400 hover:text-orange-300"
            >
              Xem tất cả →
            </Link>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
            {!loaded ? (
              <div className="p-5 text-center text-xs text-gray-500">
                Đang tải thông báo...
              </div>
            ) : items.length === 0 ? (
              <div className="p-5 text-center text-xs text-gray-500">
                Chưa có cập nhật mới nào.
              </div>
            ) : (
              items.map((item) => {
                const isFollowed = Boolean(
                  item.movieId && watchlist.includes(item.movieId),
                );
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    prefetch={false}
                    onClick={() => setOpen(false)}
                    className="flex items-start gap-3 p-3 hover:bg-white/5 transition-colors"
                  >
                    <div className="relative w-14 h-10 rounded-lg overflow-hidden bg-[#090a0f] border border-white/10 shrink-0 flex items-center justify-center">
                      {item.image ? (
                        <Image
                          src={getBunnyImageUrl(item.image, "thumb")}
                          alt={item.title}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      ) : item.type === "gallery" ? (
                        <Sparkles className="w-4 h-4 text-orange-400" />
                      ) : (
                        <Film className="w-4 h-4 text-orange-400" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-gray-100 line-clamp-1">
                          {item.title}
                        </span>
                        {isFollowed && (
                          <span className="shrink-0 text-[10px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.2 rounded">
                            ★ Theo dõi
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-gray-400 line-clamp-1 mt-0.5">
                        {item.subtitle}
                      </p>
                      <span className="text-[10px] text-gray-500">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                  </Link>
                );
              })
            )}
          </div>

          {telegramUrl && (
            <div className="p-2.5 border-t border-white/10 bg-[#0d0f18]">
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/30 text-sky-300 text-xs font-bold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Nhận thông báo tập mới qua Telegram</span>
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
