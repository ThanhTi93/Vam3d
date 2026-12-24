<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# TIÊU CHUẨN CODE SEO & AI SEARCH (cập nhật 12/2026)

Áp dụng khi tạo hoặc sửa trang, component, route, metadata hay cấu hình ảnh hưởng đến phần public của website.

Mức độ: **[BẮT BUỘC]** không được bỏ qua; **[NÊN]** làm trừ khi có lý do, và phải nêu lý do; **[TÙY CHỌN]** chỉ làm khi được yêu cầu.

## 0. Cách làm việc

- [BẮT BUỘC] Đọc stack, phiên bản framework, cấu trúc route và code hiện có trước khi sửa. Ví dụ Next.js trong file này chỉ áp dụng cho dự án Next.js App Router; stack khác thì dùng cơ chế tương đương.
- [BẮT BUỘC] Không tự đổi URL, xóa trang, sửa robots.txt, redirect hay cấu hình index nếu chưa được đồng ý.
- [BẮT BUỘC] Không bịa dữ liệu: domain, tác giả, ngày tháng, giá, đánh giá, địa chỉ, mạng xã hội, số liệu. Thiếu thì hỏi, hoặc bỏ trường đó và báo lại.
- [BẮT BUỘC] Chỉ sửa trong phạm vi yêu cầu. Thấy lỗi SEO ngoài phạm vi thì liệt kê, không tự sửa.

## 1. Nội dung

- [BẮT BUỘC] Mỗi trang phục vụ một mục đích tìm kiếm rõ ràng, trả lời được câu hỏi chính của người đọc.
- [BẮT BUỘC] Không tạo hàng loạt trang mỏng, trùng lặp hoặc chỉ thay từ khóa/địa danh.
- [BẮT BUỘC] Không nhồi từ khóa, không chèn văn bản ẩn hay chỉ dẫn dành riêng cho bot.
- [NÊN] Ưu tiên thông tin gốc: kinh nghiệm thực tế, ví dụ, dữ liệu riêng, nguồn tham khảo.
- [NÊN] Bài viết hiển thị tác giả (người hoặc tổ chức), ngày đăng, ngày cập nhật.

## 2. HTML, mobile và khả năng truy cập

- [BẮT BUỘC] `<html lang>` đúng ngôn ngữ của trang.
- [BẮT BUỘC] Một `<h1>` mô tả đúng chủ đề trang; heading phân cấp theo thứ tự, không dùng để chỉnh cỡ chữ.
- [BẮT BUỘC] Bản mobile có đầy đủ nội dung, link và structured data như desktop.
- [NÊN] Dùng thẻ ngữ nghĩa: `header`, `nav`, `main`, `article`, `section`, `aside`, `footer`.
- [NÊN] So sánh, thông số, bảng giá dùng `<table>` có `<th>`, bọc trong container cuộn ngang. Quy trình và danh sách dùng `<ol>`/`<ul>`.
- [NÊN] Form có `<label>`, nút và link dùng được bằng bàn phím, chữ đủ tương phản.

## 3. Rendering và mã trạng thái

- [BẮT BUỘC] Nội dung chính, link nội bộ, metadata và JSON-LD có trong HTML từ server (SSR/SSG/ISR). Không tải nội dung chính bằng `useEffect`.
- [BẮT BUỘC] Trang không tồn tại trả HTTP 404 thật; nội dung gỡ vĩnh viễn có thể trả 410. Lỗi server trả 5xx. Không trả trang lỗi với mã 200.
- [BẮT BUỘC] Next.js: `notFound()` chạy sau khi đã streaming vẫn trả 200. Kiểm tra dữ liệu tồn tại trước mọi `loading.tsx` hoặc `<Suspense>` bao ngoài (hoặc xử lý trong `proxy`/`middleware`), rồi xác nhận bằng `curl -I` trên bản build production.

## 4. Index và crawler

- [BẮT BUỘC] Trang public cho phép index, không vô tình bị `noindex` hay chặn crawl.
- [BẮT BUỘC] `/admin`, `/dashboard`, dữ liệu riêng tư phải có xác thực. `noindex` hay robots.txt không phải bảo mật.
- [BẮT BUỘC] Trang tìm kiếm nội bộ, trang cảm ơn: `noindex`. Trang cần `noindex` thì **không** chặn trong robots.txt, vì bot phải crawl mới thấy thẻ.
- [BẮT BUỘC] Staging/preview trả header `X-Robots-Tag: noindex, nofollow` (nên thêm mật khẩu). Xác định theo biến môi trường, và kiểm tra production không bị dính.
- [BẮT BUỘC] Bot có nhóm riêng trong robots.txt sẽ bỏ qua nhóm `*`, nên phải lặp lại hoặc gộp chung các dòng `Disallow`.
- [BẮT BUỘC] Hỏi chủ website trước khi cho phép hoặc chặn bot huấn luyện AI (`GPTBot`, `ClaudeBot`, `Google-Extended`).
- [NÊN] Kiểm tra CDN/WAF không chặn nhầm bot tìm kiếm.

Mẫu robots.txt (thay domain và đường dẫn thật):

```text
User-agent: *
User-agent: OAI-SearchBot
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
Disallow: /api/private/

Sitemap: https://example.com/sitemap.xml
```

- [BẮT BUỘC] `sitemap.xml` chỉ chứa URL canonical, trả 200, được index. `lastmod` là ngày nội dung thật sự thay đổi, không phải giờ build.
- [TÙY CHỌN] `/llms.txt`. Google Search không dùng file này.

## 5. Metadata, canonical, đa ngôn ngữ

- [BẮT BUỘC] Mỗi trang có `title` và `description` riêng, mô tả đúng nội dung. Khuyến nghị title khoảng 50–60 ký tự, description khoảng 140–160; ưu tiên rõ nghĩa hơn đủ số.
- [BẮT BUỘC] Canonical là URL tuyệt đối, mỗi trang index được tự trỏ về chính nó (Next.js: khai báo `metadataBase`).
- [BẮT BUỘC] URL có `?sort=`, `?utm_` trỏ canonical về bản gốc. Trang phân trang (`?page=2`) tự canonical. Trang lọc có giá trị tìm kiếm riêng thì hỏi trước.
- [NÊN] Open Graph (`title`, `description`, `image`, `url`, `type`) và `twitter:card`; ảnh dùng URL tuyệt đối, khoảng 1200×630.
- [NÊN] Trang public: `max-image-preview:large, max-snippet:-1, max-video-preview:-1`.
- [BẮT BUỘC] Website đa ngôn ngữ: `hreflang` hai chiều, có tự tham chiếu và `x-default`; canonical không trỏ chéo sang ngôn ngữ khác.

## 6. URL, redirect, liên kết

- [BẮT BUỘC] URL mới viết thường, không dấu, nối bằng `-`, ngắn và có nghĩa.
- [BẮT BUỘC] Đổi URL vĩnh viễn dùng 301 hoặc 308; không tạo chuỗi hay vòng lặp redirect.
- [BẮT BUỘC] Thống nhất một dạng: HTTPS, www hoặc non-www, có hoặc không dấu `/` cuối.
- [BẮT BUỘC] Điều hướng dùng `<a href>` hoặc `<Link>`, không dùng `div onClick`.
- [NÊN] Anchor text mô tả trang đích. Trang quan trọng được liên kết từ trang khác; trang con có breadcrumb hiển thị.
- [BẮT BUỘC] Link trả phí: `rel="sponsored"`. Link người dùng đăng: `rel="ugc"`. Link không muốn bảo chứng: `rel="nofollow"`. Link `target="_blank"`: thêm `rel="noopener"`.

## 7. Hình ảnh và hiệu năng

- [BẮT BUỘC] Ảnh có nội dung có `alt` mô tả đúng; ảnh trang trí dùng `alt=""`.
- [BẮT BUỘC] Khai báo `width`/`height` hoặc `aspect-ratio`.
- [BẮT BUỘC] Ảnh LCP không lazy load; dùng `fetchPriority="high"` hoặc `preload` (Next.js 16 đã deprecate `priority`). Ảnh dưới màn hình đầu lazy load.
- [NÊN] Dùng WebP/AVIF, `srcset`/`sizes` phù hợp; `<figure>` và `<figcaption>` cho ảnh cần chú thích.
- [NÊN] Mục tiêu ở phân vị 75 người dùng thật: LCP ≤ 2,5s, INP ≤ 200ms, CLS ≤ 0,1.
- [NÊN] `'use client'` chỉ ở component cần tương tác; font dùng `font-display: swap`; script bên thứ ba tải trì hoãn.
- [BẮT BUỘC] Không popup che nội dung chính khi vừa vào trang (trừ yêu cầu pháp lý như đồng ý cookie, và giữ gọn).

## 8. Structured data (JSON-LD)

- [BẮT BUỘC] Chỉ đánh dấu dữ liệu có thật và hiển thị trên trang.
- [NÊN] Chọn đúng loại: trang chủ `Organization`/`LocalBusiness` và `WebSite`; bài viết `Article`/`BlogPosting`; sản phẩm `Product`; khóa học `Course`; trang con `BreadcrumbList`.
- [BẮT BUỘC] `author` là `Person` hoặc `Organization` đúng thực tế; ngày tháng khớp giao diện.
- [BẮT BUỘC] Không hứa rich result. Không thêm `FAQPage`/`HowTo` để lấy rich result vì Google đã ngừng hiển thị.
- [BẮT BUỘC] Khi dùng `dangerouslySetInnerHTML`: `JSON.stringify(data).replace(/</g, '\\u003c')`.

## 9. Tự kiểm tra trước khi kết thúc

Chỉ lập bảng khi có tạo hoặc sửa phần public. Mỗi mục ghi `Pass / Fail / N/A / Chưa kiểm tra` kèm bằng chứng (file, lệnh, kết quả). Chưa chạy thì không được ghi Pass.

| Mục | Cách kiểm tra |
|---|---|
| Build, lint, type-check | Chạy lệnh của dự án |
| HTML từ server, một `h1` | Xem HTML trả về, không chạy JS |
| 200 / 404 / redirect | `curl -I` trên bản production |
| Title, description, canonical, OG | Xem trong HTML |
| Index: production và staging | Kiểm tra meta, header, robots.txt |
| Sitemap | URL đúng, không có trang noindex |
| Ảnh, mobile | Kiểm tra `alt`, kích thước, màn hình 360px |
| JSON-LD | Parse được, khớp giao diện |

Cuối cùng, liệt kê ngắn những việc chủ website phải tự làm: Rich Results Test, Search Console, gửi sitemap, đo Core Web Vitals thực tế.

## 10. Ràng buộc riêng của dự án Vam3D

- [BẮT BUỘC] **Giữ ổn định 100% kỹ thuật & URL**: Tuyệt đối không tự ý đổi cấu trúc URL/slug hiện có (`/`, `/[categoryName]`, `/movie/[slug]`, `/gallery/[slug]`, `/nhan-vat/[slug]`, `/tac-gia/[slug]`, `/tap-phim`, `/phim-hot`), không xóa trang đã index, không sửa `robots.txt`, `sitemap.xml` hay cấu hình redirect/index khi chưa có xác nhận rõ ràng của chủ website.
- [BẮT BUỘC] Domain canonical cố định là `https://www.vam3dhentai.online` (`www`) kèm redirect `non-www` → `www` — tuyệt đối không đổi qua lại giữa `www` và `non-www` hay gỡ redirect này.
- [BẮT BUỘC] Không tạo thêm danh mục, thể loại hay trang tag trùng nghĩa (gây trùng lặp nội dung / keyword cannibalization với các danh mục trụ cột như `/sex-ai`, `/sex-3d`, `/hentai-3d`, `/hoat-hinh-3d-trung-quoc`).
- [BẮT BUỘC] Mọi trang danh sách public (`/`, `/[categoryName]`, `/phim-hot`, `/tap-phim`, `/gallery`, `/nhan-vat`, `/dien-vien`, `/tac-gia`) phải dùng truy vấn gọn (chỉ chọn đúng cột cần render) và phân trang server (`LIMIT/OFFSET`), không nhồi mảng `episodes[]` thừa vào RSC payload.
- [BẮT BUỘC] Không tự gán điểm đánh giá giả (`aggregateRating`) nếu bảng DB không có dữ liệu đánh giá thật.
- [BẮT BUỘC] **Báo rõ tác động & rủi ro trước khi sửa, tránh sửa on-page đi sửa lại**: Trước khi đề xuất hoặc sửa bất kỳ code nào ảnh hưởng SEO/public (Title, H1, Description, cấu trúc trang, cache/ISR, schema...), phải nói rõ cho chủ website biết: (1) hiện tại có thật sự cần sửa hay đã đủ chuẩn, (2) nếu thay đổi sẽ gây tác động/rủi ro gì (như Google phải crawl và tính lại thứ hạng mất 2–4 tuần, biến động thứ hạng ngắn hạn, ảnh hưởng TTFB/CLS...), và chỉ sửa khi chủ website đồng ý. Không đề xuất tinh chỉnh lặt vặt lặp đi lặp lại trên các trang trụ cột đã ổn định; ưu tiên đóng băng on-page ít nhất 30–45 ngày để Google ổn định thứ hạng.
