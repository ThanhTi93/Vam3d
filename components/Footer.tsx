"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { slugify } from "@/lib/utils";
import {
  CATEGORY_CANONICAL_ALIASES,
  DEFAULT_CATEGORIES,
} from "@/lib/categories";

export default function Footer() {
  const pathname = usePathname();
  const [categories] = useState<any[]>(() =>
    DEFAULT_CATEGORIES.filter(
      (c) => !CATEGORY_CANONICAL_ALIASES[c.slug.toLowerCase()],
    ),
  );
  const [topMovies] = useState<{ id: number; name: string; slug?: string | null }[]>([]);

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <footer className="bg-[#090a0f] border-t border-white/5 pt-10 pb-10 md:pt-12 md:pb-12 px-4 sm:px-8 mt-14 text-gray-400">
      <div className="max-w-[1600px] mx-auto grid grid-cols-1 md:grid-cols-5 gap-8">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Image
              src="/logo.png"
              alt="Vam3D Logo"
              width={140}
              height={40}
              className="object-contain h-10 w-auto"
              style={{ aspectRatio: "140 / 40" }}
            />
          </div>
          <p className="text-xs leading-relaxed text-gray-400">
            Mạng xã hội xem phim trực tuyến miễn phí lớn nhất Việt Nam. Phim HD Vietsub, Thuyết Minh đầy đủ.
          </p>
        </div>

        {/* Dynamic Categories Column (Divided into 2-3 columns) */}
        <div className="md:col-span-2">
          <p className="text-sm font-bold text-white uppercase tracking-wider mb-4">Thể Loại Phim</p>
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-xs">
            {categories.map((cat) => {
              const href = `/${cat.slug || slugify(cat.name) || encodeURIComponent(cat.name)}`;
              return (
                <li key={cat.id}>
                  <Link href={href} prefetch={false} className="hover:text-orange-500 transition-colors flex items-center gap-1.5 line-clamp-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-500/60 shrink-0" />
                    {cat.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Dynamic Featured Movies Column */}
        <div>
          <p className="text-sm font-bold text-white uppercase tracking-wider mb-4">Phim Nổi Bật</p>
          <ul className="space-y-2 text-xs">
            {topMovies.length > 0 ? (
              topMovies.map((m) => {
                const href = `/movie/${m.slug || m.id}`;
                return (
                  <li key={m.id}>
                    <Link href={href} prefetch={false} className="hover:text-orange-500 transition-colors line-clamp-1 flex items-center gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-amber-400/60 shrink-0" />
                      {m.name}
                    </Link>
                  </li>
                );
              })
            ) : (
              <>
                <li><Link href="/phim-hot" prefetch={false} className="hover:text-orange-500 transition-colors">Phim Hot Đang Chiếu</Link></li>
                <li><Link href="/nhan-vat" prefetch={false} className="hover:text-orange-500 transition-colors">Kho Nhân Vật 3D</Link></li>
                <li><Link href="/gallery" prefetch={false} className="hover:text-orange-500 transition-colors">Bộ Sưu Tập AI</Link></li>
              </>
            )}
          </ul>
        </div>

        {/* Info & Contact Column */}
        <div>
          <p className="text-sm font-bold text-white uppercase tracking-wider mb-4">Thông Tin &amp; Liên Hệ</p>
          <ul className="space-y-2 text-xs mb-4">
            <li><Link href="/tac-gia" prefetch={false} className="hover:text-orange-500 transition-colors font-semibold text-orange-400">✍️ Tác Giả Phim 3D</Link></li>
            <li><Link href="/gioi-thieu" prefetch={false} className="hover:text-orange-500 transition-colors">Giới thiệu</Link></li>
            <li><Link href="/dieu-khoan-su-dung" prefetch={false} className="hover:text-orange-500 transition-colors">Điều khoản sử dụng</Link></li>
            <li><Link href="/chinh-sach-bao-mat" prefetch={false} className="hover:text-orange-500 transition-colors">Chính sách bảo mật</Link></li>
            <li><Link href="/khieu-nai-ban-quyen" prefetch={false} className="hover:text-orange-500 transition-colors">Khiếu nại bản quyền</Link></li>
          </ul>
          <p className="text-[11px] text-gray-400 mb-1">Email hỗ trợ:</p>
          <p className="text-xs font-bold text-orange-500">contact@vam3dhentai.online</p>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto border-t border-white/5 mt-8 pt-6 flex flex-col md:flex-row items-center justify-between text-xs text-gray-400 gap-4">
        <p>© 2026 Vam3D. All rights reserved.</p>
        <p>Lưu ý: Nội dung trên website chỉ dành cho người dùng từ 18 tuổi trở lên (RTA).</p>
      </div>
    </footer>
  );
}
