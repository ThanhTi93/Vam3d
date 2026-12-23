---
trigger: always_on
description: Bộ nguyên tắc chuẩn web.dev & Lighthouse đầy đủ (Performance / Core Web Vitals, Image & Video Delivery, JS/Cache/bfcache, Web Fonts, Accessibility WCAG AA, Mobile UX, Best Practices & Security) bắt buộc áp dụng khi code dự án Vam3D.
---

# NGUYÊN TẮC CODE CHUẨN WEB.DEV & LIGHTHOUSE (Vam3D)

Áp dụng song song với `.agents/rules/seo-ai-search-standards.md` mỗi khi viết hoặc sửa UI, component, route, media hay cấu hình của dự án.

## 1. Performance & Core Web Vitals (Mục tiêu p75: LCP ≤ 2,5s | INP ≤ 200ms | CLS ≤ 0,1)

- **TTFB nhanh (< 200ms) & bảo vệ ISR Cache**:
  - Không tự ý đọc `searchParams`, `cookies()` hay `headers()` trực tiếp trong trang public đang dùng Static ISR (như `app/page.tsx`) vì sẽ ép route sang Dynamic `no-store` và làm TTFB tăng > 1s. Nếu cần tìm kiếm/lọc trên trang tĩnh, tách sang Client Component + API route gọn có `Cache-Control`.
  - Mọi truy vấn DB trên trang danh sách đều chọn đúng cột cần render + `LIMIT/OFFSET` + `Promise.all` chạy song song.
- **Critical Rendering Path (LCP / FCP) & Resource Hints**:
  - Giữ `compress: true` và `experimental.inlineCss: true` trong `next.config.ts` để loại bỏ CSS chặn hiển thị.
  - Phần tử LCP (ảnh đầu màn hình) phải có sẵn trong HTML SSR, **không** lazy-load, dùng `fetchPriority="high"` (hoặc `preload`).
  - Có thể dùng `preconnect` cho tối đa 1–2 domain tài nguyên trọng yếu (như Cloudflare R2 CDN), tránh `preconnect` tràn lan.
  - Mọi script bên thứ ba (Google Analytics, tracker...) chỉ tải trì hoãn (`strategy="lazyOnload"` hoặc `requestIdleCallback`).
- **JavaScript, Forced Reflow & INP ≤ 200ms**:
  - Giữ `'use client'` ở phạm vi nhỏ nhất; dùng `next/dynamic` (lazy-load) cho component nặng không nằm trên màn hình đầu (Modal, Video Player, Chart, trình tải ảnh).
  - Không chạy tác vụ nặng đồng bộ (> 50ms) trong event handler (`onClick`, `onChange`); debounce tìm kiếm/nhập liệu.
  - Tránh **Forced Reflow / Layout Thrashing**: không đọc thuộc tính hình học DOM (`offsetWidth`, `innerWidth`, `getBoundingClientRect`) xen kẽ khi ghi style hoặc trong quá trình hydrate (ưu tiên `window.matchMedia`).
- **HTTP Cache & Back/Forward Cache (`bfcache`)**:
  - Tài nguyên tĩnh / ảnh trên Cloudflare R2 luôn đặt `Cache-Control: public, max-age=31536000, immutable`.
  - Không dùng `unload` event listener và tránh ép `Cache-Control: no-store` trên trang public để trình duyệt giữ được **bfcache** (bấm Back quay lại trang tức thì 0ms).

## 2. Phân phối Hình Ảnh, Video & Web Fonts

- **Ảnh WebP đúng kích thước hiển thị**:
  - Mọi ảnh UI, logo, card phim, tập phim và bìa bộ sưu tập phải dùng **WebP** đúng kích thước hiển thị (`logo.webp` ~5KB, `.thumb.webp` 420–520px trên Cloudflare R2 cho thẻ card/mobile); chỉ tải bản gốc 4K khi mở trang chi tiết xem ảnh.
  - Khi thêm ảnh mới vào `public/` hoặc luồng upload, luôn nén WebP tối ưu trước khi dùng và có cơ chế fallback an toàn nếu cần.
- **Chống vỡ ảnh & chống CLS**:
  - Mọi `<Image>` / `<img>` / `<video>` / `<iframe>` bắt buộc khai báo `width`/`height` hoặc `fill` kèm container có `aspect-ratio` cố định và `sizes` phù hợp; không bóp méo tỷ lệ gốc.
  - Ảnh có nội dung phải có `alt` mô tả đúng; ảnh trang trí dùng `alt=""`.
- **Video Player**:
  - Trước khi người dùng bấm Play: giữ `preload="none"` để không kéo nặng LCP/băng thông ban đầu.
  - Ngay khi bấm Play: chuyển `preload="auto"` và cấu hình buffer mượt (`maxBufferLength >= 60`, `maxBufferSize >= 60MB` cho HLS).
- **Web Fonts**:
  - Ưu tiên system font (như Vam3D đang dùng) hoặc `next/font` tự host kèm `display: "swap"` / `"optional"`; tránh tải thừa nhiều font-weight gây trễ FCP/CLS.

## 3. Ổn định Bố Cục (CLS ≤ 0,1) & Hydration Sạch

- **Không giật bố cục khi hydrate**:
  - `<Suspense fallback>` (ví dụ ô tìm kiếm trên Header) phải có cùng kích thước (`height`, `flex-1`, `width`) với component thật.
  - Không đổi trạng thái hiển thị khác kích thước khi đang tải auth/state (ví dụ không thay cụm nút bằng chấm tròn nhỏ rồi bật lại).
  - Thêm `whitespace-nowrap shrink-0` cho các nút ngắn trên Header để không rớt dòng trên màn hình 360px.
- **0 lỗi Hydration Mismatch**:
  - Không rẽ nhánh `typeof window !== "undefined"` hay dùng `Date.now()` / `Math.random()` trực tiếp trong giá trị render JSX (như `href`, text); hãy dùng `usePathname()`, `useSearchParams()` hoặc đặt `suppressHydrationWarning` cho thời gian tương đối.
- **Animation**: Chỉ animate `transform` và `opacity`; tránh animate `top`, `left`, `width`, `height`.

## 4. Khả Năng Truy Cập (Accessibility – WCAG AA) & Mobile UX

- **Độ tương phản màu chữ/nền ≥ 4,5:1**:
  - Trên nền tối (`#090a0f`, `#131520`), dùng tối thiểu `text-gray-400` cho văn bản (tránh `text-gray-500` / `text-gray-600`).
  - Nút chữ trắng trên nền cam dùng tối thiểu `bg-orange-700` (tránh `bg-orange-500` chữ trắng vì tỷ lệ tương phản < 4,5:1).
- **Phân biệt liên kết**: Mọi thẻ `<Link>` / `<a>` nằm bên trong đoạn văn (`<p>`) bắt buộc có gạch chân (`underline underline-offset-2`), không chỉ phân biệt bằng màu sắc.
- **Ngữ nghĩa, Heading, Bàn phím & Form**:
  - Mỗi trang đúng **1 `<h1>`**; heading giảm dần tuần tự (`h1` → `h2` → `h3`), tuyệt đối không nhảy cóc (như `h2` → `h4`).
  - Hành động bấm dùng `<button type="button">`, điều hướng dùng `<Link>` / `<a href>`; nút chỉ có icon bắt buộc có `aria-label`.
  - Hỗ trợ điều hướng bàn phím (`:focus-visible` rõ ràng, modal đóng bằng `Esc`); ô input có `<label>` hoặc `aria-label` và `autocomplete` phù hợp.
- **Mobile Tap Targets & Viewport**:
  - Vùng bấm (nút, phân trang, icon) trên mobile tối thiểu `40×40px` (khuyến nghị `44–48px`) và có khoảng cách đủ để tránh bấm nhầm; không khóa zoom (`user-scalable=no`).

## 5. Best Practices, Kiến trúc & Bảo Mật

- Giữ nguyên 3 Security Headers chuẩn trong `next.config.ts` (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`).
- 100% tài nguyên qua HTTPS, 0 lỗi Console, không dùng API trình duyệt đã lỗi thời.
- Không đặt tiền tố `NEXT_PUBLIC_` cho bất kỳ secret/token nào; mã hóa credential nhạy cảm trong DB; mọi API/Server Action của `/admin` bắt buộc kiểm tra `verifyAdmin()`.
- Tái sử dụng component chung (như `EpisodeCard`, `MovieCard`, `HomeGalleryCard`) thay vì copy-paste trùng lặp nhiều nơi.
