---
trigger: always_on
description: Tiêu chuẩn code SEO & AI Search (12/2026) bắt buộc cho mọi thay đổi public trong dự án Vam3D.
---

Áp dụng đầy đủ toàn bộ quy tắc trong `AGENTS.md` (mục `# TIÊU CHUẨN CODE SEO & AI SEARCH (cập nhật 12/2026)` và mục `## 10. Ràng buộc riêng của dự án Vam3D`) khi tạo hoặc chỉnh sửa bất kỳ trang, component, route, metadata, sitemap, robots.txt hay cấu hình nào ảnh hưởng đến phần public của website Vam3D.

Nhắc lại các ràng buộc không được vi phạm (Giữ ổn định 100% kỹ thuật & URL):
- Không tự đổi cấu trúc URL / slug, không xóa trang, không sửa `robots.txt`, `sitemap.xml`, `canonical`, redirect hoặc cấu hình index nếu chủ website chưa đồng ý.
- Giữ cố định domain chuẩn `https://www.vam3dhentai.online` (`www`) và lệnh chuyển hướng `non-www` → `www`; tuyệt đối không đổi qua lại giữa `www` và `non-www`.
- Không tự tạo thêm danh mục / thể loại / trang tag trùng nghĩa hoặc lặp lại cùng danh sách phim (tránh keyword cannibalization).
- Không bịa dữ liệu (đánh giá, số lượt vote, ngày tháng, tác giả, số liệu); thiếu thì bỏ trường đó và báo lại.
- Chỉ sửa trong phạm vi yêu cầu; thấy lỗi SEO ngoài phạm vi thì liệt kê, không tự sửa.
- **Bắt buộc báo rõ tác động & rủi ro trước khi đề xuất/thực hiện sửa code SEO hoặc giao diện public:** luôn nêu rõ (1) code hiện tại đã ổn hay thật sự cần sửa, (2) nếu sửa sẽ ảnh hưởng gì (ví dụ: đổi Title/H1/Description khiến Google phải crawl & đánh giá lại thứ hạng mất 2–4 tuần; đổi trang tĩnh có thể phá ISR/tăng TTFB; đổi DOM có thể gây CLS), và (3) chỉ sửa khi chủ website đã nắm rõ tác động và đồng ý. Không đề xuất sửa lặt vặt đi sửa lại các trang đã đạt chuẩn (~90–95%) mà nên ưu tiên đóng băng on-page ít nhất 30–45 ngày.
- Khi có sửa phần public, luôn lập bảng tự kiểm tra ở mục 9 kèm bằng chứng thật trước khi kết thúc.
