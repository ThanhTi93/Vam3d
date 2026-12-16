import { getSiteUrl, getBunnyImageUrl, slugify } from "@/lib/utils";

function getTelegramConfig() {
  const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const channelId = (process.env.TELEGRAM_CHANNEL_ID || "").trim();
  if (!token || !channelId) return null;
  return { token, channelId };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function sendTelegramPost(params: {
  caption: string;
  targetUrl: string;
  buttonText: string;
  photoUrl?: string | null;
}): Promise<boolean> {
  const cfg = getTelegramConfig();
  if (!cfg) return false;

  const replyMarkup = {
    inline_keyboard: [[{ text: params.buttonText, url: params.targetUrl }]],
  };

  const resolvedPhoto =
    params.photoUrl && params.photoUrl.trim()
      ? getBunnyImageUrl(params.photoUrl.trim(), "display")
      : "";

  if (resolvedPhoto.startsWith("https://")) {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${cfg.token}/sendPhoto`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: cfg.channelId,
            photo: resolvedPhoto,
            caption: params.caption.slice(0, 1000),
            parse_mode: "HTML",
            reply_markup: replyMarkup,
          }),
          signal: AbortSignal.timeout(8_000),
        },
      );
      if (res.ok) return true;
    } catch {
      // Fall through to text message
    }
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${cfg.token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: cfg.channelId,
          text: params.caption.slice(0, 3500),
          parse_mode: "HTML",
          disable_web_page_preview: false,
          reply_markup: replyMarkup,
        }),
        signal: AbortSignal.timeout(8_000),
      },
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function notifyTelegramNewEpisode(params: {
  movieName?: string | null;
  movieSlug?: string | null;
  movieId?: number | null;
  episodeName: string;
  episodeSlug?: string | null;
  bannerUrl?: string | null;
}): Promise<boolean> {
  const siteUrl = getSiteUrl();
  const moviePart =
    params.movieSlug ||
    (params.movieName ? slugify(params.movieName) : "") ||
    (params.movieId ? String(params.movieId) : "");
  const epPart = params.episodeSlug || slugify(params.episodeName);
  const targetUrl = moviePart
    ? `${siteUrl}/movie/${encodeURIComponent(moviePart)}${epPart ? `?ep=${encodeURIComponent(epPart)}` : ""}`
    : `${siteUrl}/tap-phim`;

  const lines = [
    `🔥 <b>TẬP PHIM MỚI VỪA LÊN SÓNG!</b>`,
    params.movieName ? `🎬 <b>Phim:</b> ${escapeHtml(params.movieName)}` : "",
    `📺 <b>Tập:</b> ${escapeHtml(params.episodeName)}`,
    ``,
    `👉 Xem Full HD / 4K ngay tại Vam3D:`,
    targetUrl,
  ].filter(Boolean);

  return sendTelegramPost({
    caption: lines.join("\n"),
    targetUrl,
    buttonText: "🎬 Xem Tập Mới Ngay",
    photoUrl: params.bannerUrl,
  });
}

export async function notifyTelegramNewGallery(params: {
  galleryName: string;
  gallerySlug?: string | null;
  galleryId?: number | null;
  coverUrl?: string | null;
  imageCount?: number;
}): Promise<boolean> {
  const siteUrl = getSiteUrl();
  const slugPart =
    params.gallerySlug ||
    slugify(params.galleryName) ||
    (params.galleryId ? String(params.galleryId) : "");
  const targetUrl = slugPart
    ? `${siteUrl}/gallery/${encodeURIComponent(slugPart)}`
    : `${siteUrl}/gallery`;

  const lines = [
    `✨ <b>BỘ SƯU TẬP ẢNH AI 4K MỚI!</b>`,
    `🖼️ <b>Album:</b> ${escapeHtml(params.galleryName)}`,
    params.imageCount && params.imageCount > 0
      ? `📸 <b>Số lượng:</b> ${params.imageCount} ảnh sắc nét 4K`
      : "",
    ``,
    `👉 Xem trọn bộ ngay tại Vam3D:`,
    targetUrl,
  ].filter(Boolean);

  return sendTelegramPost({
    caption: lines.join("\n"),
    targetUrl,
    buttonText: "🖼️ Xem Bộ Sưu Tập 4K",
    photoUrl: params.coverUrl,
  });
}
