---
name: webdev-audit
description: >-
  Comprehensive technical audit workflow based on web.dev and Google Lighthouse
  (Performance/Core Web Vitals, TTFB/ISR, Image Delivery, CLS/Hydration,
  Accessibility WCAG AA, SEO & Security) for the Vam3D Next.js project.
  Use when the user asks to audit site performance, PageSpeed, web.dev compliance,
  or check production health before/after deployment.
---

# Web.dev & Lighthouse Technical Audit (Vam3D)

Use this runbook whenever auditing Vam3D against **web.dev** and **Google Lighthouse** standards.

## Audit Procedure

### 1. Build & Route Rendering Check (TTFB / ISR)
- Run `npm run build` (or inspect recent build output) and verify route symbols:
  - `/` must be `○` (Static ISR, `revalidate = 3600`), **not** `ƒ` (Dynamic `no-store`).
  - Check for accidental `searchParams`, `cookies()`, or `headers()` reads in static public pages.
- On live production (`https://www.vam3dhentai.online/`), measure TTFB & cache headers:
  ```powershell
  curl.exe -s -o NUL -w "HTTP: %{http_code} | TTFB: %{time_starttransfer}s | Total: %{time_total}s`n" https://www.vam3dhentai.online/
  curl.exe -sI https://www.vam3dhentai.online/
  ```
  - Target: `HTTP 200`, `TTFB < 0.3s` on cached hit, `x-nextjs-cache: HIT`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`.

### 2. Critical Rendering Path (CSS / JS / Fonts)
- Verify `next.config.ts` keeps `compress: true` and `experimental.inlineCss: true`.
- Check live HTML has `0` render-blocking external `<link rel="stylesheet">` tags (or minimal critical CSS inlined).
- Verify all third-party `<Script>` tags (e.g., Google Analytics) use `strategy="lazyOnload"`.

### 3. Image & Media Delivery (WebP / Sizing / LCP)
- Check `public/` for oversized PNG/JPG assets used in UI (logo must be `logo.webp` ~5KB).
- Inspect live homepage `<img>` tags:
  - All card thumbnails (`/movies/`, `/banners/`, `/ai_galleries/`) must use `.thumb.webp` (420–520px).
  - First 4 above-the-fold LCP images must have `fetchPriority="high"` and **not** `loading="lazy"`.
  - Every `<img>` / `<Image>` must have `alt` and explicit `width`/`height` or `fill` + `aspect-ratio` + `sizes`.
- Check `VideoPlayer.tsx`: `preload="none"` before click, `preload="auto"` on play, HLS buffer `>= 60s` / `>= 60MB`.

### 4. CLS & Hydration Integrity
- Inspect `Header.tsx` and top-of-page client components:
  - `<Suspense fallback>` dimensions must match real component dimensions.
  - No `w-8 h-8` loading dot replacing full buttons during auth load.
  - No `typeof window !== "undefined"` branches inside JSX attribute/text renders.

### 5. Accessibility (WCAG AA)
- Search for low-contrast classes on dark backgrounds (`text-gray-500`, `text-gray-600` on `#090a0f`/`#131520`) and white text on `bg-orange-500` buttons (must be `bg-orange-700` or darker).
- Check heading hierarchy on audited pages: exactly one `<h1>`, strictly sequential (`h1` → `h2` → `h3`, never skipping levels).
- Verify inline links inside `<p>` have `underline underline-offset-2`.
- Verify icon-only `<button>` elements have `aria-label` and mobile tap targets are `>= 40px`.

### 6. SEO & Security Sanity
- Confirm `non-www` (`https://vam3dhentai.online/`) returns `308`/`301` to `https://www.vam3dhentai.online/`.
- Confirm `https://www.vam3dhentai.online/sitemap.xml` returns `200 OK` with valid XML.
- Confirm no secrets use `NEXT_PUBLIC_` prefix and all `/admin` actions call `verifyAdmin()`.

## Reporting Format
Present findings as a concise table grouped by **Pass / Warning / Fail** with exact file paths, measured metrics, and zero-risk fix recommendations. Never modify URLs, redirects, `robots.txt`, or `sitemap.xml` without explicit user approval.
