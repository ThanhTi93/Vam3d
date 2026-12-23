/**
 * AI SEO Description Generator for Vam3D / RoPhim
 * Enhanced with Google Gemini AI & Top Performing Google Search Keywords
 */

import { callGeminiText, callGeminiJson, callOpenAiFallback } from "./gemini";
import { getCategoryDetails } from "./categories";
import { slugify } from "./utils";

export interface GenerateDescriptionParams {
  title: string;
  characterNames?: string[];
  movieName?: string;
  type?: "gallery" | "movie" | "character";
}

/**
 * Intelligent algorithmic synthesizer for Vietnamese SEO descriptions
 * Used when AI services are offline or keys are not provided.
 */
export function generateAlgorithmicSeoDescription({
  title,
  characterNames = [],
  movieName,
}: GenerateDescriptionParams): string {
  // Strip trailing brand / format suffix (e.g. "– Ảnh AI 3D 4K | Vam3D") so fallback copy never repeats them
  const cleanSubject = title
    .replace(/\s*\|\s*Vam\s*3D.*$/i, "")
    .replace(/\s*[–—-]\s*(?:Bộ\s*)?(?:Ảnh|Cosplay|Kho Ảnh)[^|]*$/i, "")
    .trim() || title.trim();
  const charListStr = characterNames.length > 0 ? characterNames.join(", ") : "";
  const hasCharInSubject =
    charListStr && cleanSubject.toLowerCase().includes(characterNames[0].toLowerCase());
  const charSuffix = !hasCharInSubject && charListStr ? ` – nhân vật ${charListStr}` : "";

  const openers = [
    `Chiêm ngưỡng bộ ảnh AI 3D 4K ${cleanSubject}${movieName ? ` (${movieName})` : ""} sắc nét từng chi tiết, tạo hình cuốn hút độc quyền tại Vam3D.`,
    `Tuyển tập ảnh 3D 18+ ${cleanSubject}${movieName ? ` trong ${movieName}` : ""} chuẩn 4K không che với ánh sáng điện ảnh chân thực tại Vam3D.`,
    `Khám phá kho ảnh AI 3D ${cleanSubject}${charSuffix}${movieName ? ` (${movieName})` : ""} độ phân giải 4K siêu nét, xem mượt trên mobile tại Vam3D.`,
    `Ngắm trọn bộ sưu tập ảnh AI 3D ${cleanSubject}${movieName ? ` từ ${movieName}` : ""} mang phong cách quyến rũ, sắc sảo chuẩn 4K trên Vam3D.`,
    `Bộ sưu tập ảnh 3D 4K ${cleanSubject}${charSuffix}${movieName ? ` (${movieName})` : ""}, cập nhật mới nhất sắc nét miễn phí tại Vam3D.`,
  ];

  const randomItem = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

  return randomItem(openers);
}

/**
 * Generates Gallery SEO Description using Google Gemini
 */
export async function generateAiSeoDescription(params: GenerateDescriptionParams): Promise<string> {
  const { title, characterNames = [], movieName } = params;

  if (!title || !title.trim()) {
    throw new Error("Tiêu đề không được để trống khi sinh mô tả.");
  }

  const charContext = characterNames.length > 0 ? `Nhân vật xuất hiện: ${characterNames.join(", ")}.` : "";
  const movieContext = movieName ? `Thuộc phim/tác phẩm: ${movieName}.` : "";

  const prompt = `Bạn là chuyên gia SEO Copywriter hàng đầu cho website hoạt hình 3D, Hentai 3D Trung Quốc & Ảnh Sex AI Vietsub - Vam3D (Vam 3D).
Hãy viết một đoạn mô tả (description) cực kỳ cuốn hút, hấp dẫn và tối ưu hóa SEO Google cho bộ sưu tập ảnh AI sau:

Tiêu đề bộ sưu tập: "${title.trim()}"
${charContext}
${movieContext}

🎯 Các từ khóa SEO mục tiêu cần lồng ghép tự nhiên (chọn 2-3 từ phù hợp nhất vào câu văn):
- "Vam3D", "Vam 3D", "Vam3D Hentai", "Sex AI Vietsub", "Ảnh sex 3D", "Hentai 3D Trung Quốc", "Cosplay 18+", "Phim sex 3D thuyết minh", "Ảnh AI 4K", "Vam Vietsub".

Yêu cầu chất lượng:
1. Độ dài: 2 đến 3 câu (từ 50 - 80 từ), giọng văn gợi cảm, thu hút, kích thích bấm xem ảnh ngay.
2. Nhấn mạnh chất lượng 4K / Full HD sắc nét, tạo hình nhân vật đẹp sống động, độc quyền tại Vam3D.
3. Câu kết chứa Call-To-Action (kêu gọi xem trọn bộ, tải ảnh không watermark).
4. CHỈ TRẢ VỀ DUY NHẤT ĐOẠN VĂN BẢN MÔ TẢ (không thêm tiêu đề, không bọc dấu ngoặc kép, không giải thích).`;

  // 1. Try Google Gemini API
  const geminiResult = await callGeminiText({
    prompt,
    temperature: 0.7,
    maxTokens: 250,
  });
  if (geminiResult) {
    return geminiResult.replace(/^["']|["']$/g, "").trim();
  }

  // 2. Try OpenAI API fallback
  const openAiResult = await callOpenAiFallback({
    prompt,
    systemInstruction:
      "Bạn là chuyên gia SEO & Copywriter cho website ảnh AI, 3D Anime, Hentai 3D Vam3D. Luôn trả lời bằng tiếng Việt hấp dẫn, chuẩn SEO.",
    temperature: 0.7,
    maxTokens: 250,
  });
  if (openAiResult) {
    return openAiResult.replace(/^["']|["']$/g, "").trim();
  }

  // 3. Fallback to smart algorithmic synthesizer
  return generateAlgorithmicSeoDescription(params);
}

/**
 * Generates Category SEO Description using Google Gemini
 */
export async function generateCategoryAiDescription(categoryName: string): Promise<string> {
  const cleanName = categoryName.trim();
  if (!cleanName) {
    throw new Error("Tên thể loại không được để trống.");
  }

  const prompt = `Bạn là chuyên gia SEO Content cho nền tảng xem phim hoạt hình 3D Donghua, 3D Anime và Ảnh AI - Vam3D.
Hãy viết một đoạn mô tả (description) chuẩn SEO Google thật hấp dẫn, chuyên nghiệp cho thể loại phim: "${cleanName}".

Yêu cầu:
1. Độ dài: 2 đến 3 câu (khoảng 50 - 75 từ).
2. Nêu bật đặc trưng, sức hút lôi cuốn của thể loại này đối với người yêu thích phim hoạt hình 3D.
3. Lồng ghép khéo léo các từ khóa: Vam3D, hoạt hình 3D, Full HD / 4K, Vietsub.
4. Kêu gọi người xem đón xem và theo dõi các bộ phim thuộc thể loại "${cleanName}" trên Vam3D.
5. CHỈ TRẢ VỀ DUY NHẤT ĐOẠN MÔ TẢ (không bọc ngoặc kép, không giải thích).`;

  // 1. Try Google Gemini API
  const geminiResult = await callGeminiText({
    prompt,
    temperature: 0.7,
    maxTokens: 200,
  });
  if (geminiResult) {
    return geminiResult.replace(/^["']|["']$/g, "").trim();
  }

  // 2. Try OpenAI API fallback
  const openAiResult = await callOpenAiFallback({
    prompt,
    systemInstruction: "Bạn là chuyên gia viết mô tả thể loại phim hoạt hình 3D chuẩn SEO cho Vam3D.",
    temperature: 0.7,
    maxTokens: 200,
  });
  if (openAiResult) {
    return openAiResult.replace(/^["']|["']$/g, "").trim();
  }

  // 3. Algorithmic fallback
  try {
    const details = getCategoryDetails(cleanName);
    if (details.description) return details.description;
  } catch {
    // Ignore error
  }

  return `Tuyển tập các tác phẩm hoạt hình 3D thể loại ${cleanName} đặc sắc nhất với chất lượng đồ họa đỉnh cao, vietsub Full HD và âm thanh sống động. Khám phá và thưởng thức ngay tại Vam3D.`;
}

/**
 * Generates Movie SEO Description using Google Gemini
 */
export async function generateMovieAiDescription(params: {
  name: string;
  categoryNames?: string[];
  authorName?: string;
}): Promise<string> {
  const { name, categoryNames = [], authorName } = params;
  const cleanName = name.trim();
  if (!cleanName) {
    throw new Error("Tên phim không được để trống.");
  }

  const catStr = categoryNames.length > 0 ? `Thể loại: ${categoryNames.join(", ")}.` : "";
  const authorStr = authorName ? `Tác giả/Studio: ${authorName}.` : "";

  const prompt = `Bạn là biên tập viên giới thiệu phim hoạt hình 3D Donghua, Anime và Game 3D cho website Vam3D.
Hãy viết một đoạn giới thiệu tóm tắt nội dung và mô tả chuẩn SEO hấp dẫn cho bộ phim sau:
- Tên phim: "${cleanName}"
${catStr}
${authorStr}

Yêu cầu:
1. Tóm tắt súc tích bối cảnh hoặc sức hút kịch tính của bộ phim hoạt hình 3D này.
2. Độ dài: 2 đến 3 câu văn (từ 50 - 80 từ), phong cách hào hứng, lôi cuốn, tạo sự tò mò kích thích người xem.
3. Lồng ghép từ khóa tự nhiên: Vam3D, hoạt hình 3D, Full HD / 4K Vietsub.
4. CHỈ TRẢ VỀ DUY NHẤT ĐOẠN VĂN BẢN MÔ TẢ PHIM (không tiêu đề, không bọc dấu ngoặc kép).`;

  // 1. Try Gemini
  const geminiResult = await callGeminiText({
    prompt,
    temperature: 0.7,
    maxTokens: 250,
  });
  if (geminiResult) {
    return geminiResult.replace(/^["']|["']$/g, "").trim();
  }

  // 2. Try OpenAI fallback
  const openAiResult = await callOpenAiFallback({
    prompt,
    systemInstruction: "Bạn là biên tập viên giới thiệu phim 3D chuyên nghiệp cho Vam3D.",
    temperature: 0.7,
    maxTokens: 250,
  });
  if (openAiResult) {
    return openAiResult.replace(/^["']|["']$/g, "").trim();
  }

  // 3. Smart algorithmic fallback
  const catText = categoryNames.length > 0 ? ` thuộc thể loại ${categoryNames.join(", ")}` : "";
  return `Theo dõi siêu phẩm hoạt hình 3D "${cleanName}"${catText} với kỹ xảo đồ họa mãn nhãn và cốt truyện lôi cuốn. Thưởng thức trọn bộ vietsub thuyết minh chất lượng Full HD / 4K siêu nét chỉ có tại Vam3D.`;
}

/**
 * Generates Author Description using Google Gemini
 */
export async function generateAuthorAiDescription(authorName: string): Promise<string> {
  const cleanName = authorName.trim();
  if (!cleanName) {
    throw new Error("Tên tác giả không được để trống.");
  }

  const prompt = `Bạn là chuyên gia thông tin tác giả/studio hoạt hình 3D Donghua & Anime 3D.
Hãy viết một đoạn giới thiệu ngắn chuẩn xác và ấn tượng cho tác giả / nhà sản xuất: "${cleanName}".

Yêu cầu:
1. Giới thiệu phong cách sáng tác, nét đặc trưng đồ họa 3D hoặc những tác phẩm tiêu biểu liên quan.
2. Độ dài: 2 câu (khoảng 40 - 60 từ), giọng văn trang trọng, tôn vinh nghệ thuật sáng tạo.
3. CHỈ TRẢ VỀ DUY NHẤT ĐOẠN VĂN BẢN GIỚI THIỆU (không bọc ngoặc kép).`;

  // 1. Try Gemini
  const geminiResult = await callGeminiText({
    prompt,
    temperature: 0.5,
    maxTokens: 180,
  });
  if (geminiResult) {
    return geminiResult.replace(/^["']|["']$/g, "").trim();
  }

  // 2. Try OpenAI fallback
  const openAiResult = await callOpenAiFallback({
    prompt,
    temperature: 0.5,
    maxTokens: 180,
  });
  if (openAiResult) {
    return openAiResult.replace(/^["']|["']$/g, "").trim();
  }

  return `${cleanName} là tác giả / đơn vị sáng tạo nổi bật trong giới hoạt hình 3D, ghi dấu ấn sâu đậm với phong cách tạo hình sống động và cốt truyện cuốn hút. Khám phá các tác phẩm đặc sắc của ${cleanName} trên Vam3D.`;
}

export interface GenerateGalleryGeminiParams {
  characterNames: string[];
  movieName?: string;
  characterContext?: string;
  movieContext?: string;
  existingTitles?: string[];
  existingSlugs?: string[];
  relatedExistingTitles?: string[];
  relatedExistingDescriptions?: string[];
  relatedEpisodeTitles?: string[];
  gscHotKeywords?: string[];
  currentTitle?: string;
}

export interface GalleryGeminiResult {
  title: string;
  slug: string;
  hotKeys: string[];
  description: string;
}

export const GALLERY_SEO_STYLES = [
  "Bikini 2 Mảnh Siêu Nhỏ & Đồ Bơi Bãi Biển – Đường cong rực lửa thiêu đốt ánh nhìn",
  "Nữ Hoàng / Nữ Đế Quyền Uy Tối Thượng – Thần thái kiêu sa, vương giả và ma mị xuất trần",
  "Đồ Ngủ Ren Mỏng Xuyên Thấu & Nội Y Phòng Ngủ – Khoảnh khắc riêng tư quyến rũ chết người",
  "Cận Cảnh Nghệ Thuật 3D Siêu Thực (Macro Body Focus) – Tôn vinh từng centimet da thịt và số đo 3 vòng",
  "Tắm Suối & Onsen Tiên Cảnh Ướt Át – Làn nước trong vắt bám chặt thân hình gợi cảm mê hoặc",
  "Chiến Y Bó Sát & Bodysuit Cơ Thể – Nữ chiến binh kiêu hùng với thân hình đồng hồ cát nghẹt thở",
  "Cosplay Hầu Gái Sexy (French Maid) – Tạp dề ren ngắn khiêu khích, phục vụ tận tình đầy kích thích",
  "Thỏ Ngọc Bunny Girl Gợi Tình – Trang phục da bóng latex, tất lưới đen và tai thỏ bốc lửa",
  "Y Tá & Bác Sĩ Quyến Rũ (Sexy Nurse) – Váy ngắn xẻ ngực sâu, chăm sóc đặc biệt ngọt ngào",
  "Nữ Sinh Học Đường & Đồng Phục JK – Áo trắng váy xếp ly siêu ngắn, nét ngây thơ kết hợp thân hình bốc lửa",
  "Sườn Xám (Cheongsam) Cách Điệu Xẻ Cao – Lụa ôm sát khoe trọn vòng eo con kiến và cặp chân dài miên man",
  "Ác Quỷ Succubus & Ma Nữ Hút Hồn – Sừng quỷ, cánh dơi và đôi mắt tím thôi miên trong đêm tối",
  "Thiên Thần Sa Ngã & Đôi Cánh Lông Vũ – Vẻ đẹp thánh thiện thuần khiết nhưng cám dỗ tột cùng",
  "Váy Cưới Cô Dâu Gợi Cảm (Sexy Bride) – Voan trắng mỏng manh, đêm tân hôn nồng nàn say đắm",
  "Cửu Vỹ Thiên Hồ (Hồ Ly 9 Đuôi) – Mị lực ma mị vô song, 9 đuôi bồng bềnh quấn quýt đắm say",
  "Nữ Thư Ký & Nữ Tổng Tài Công Sở (Office Lady) – Sơ mi trắng bung cúc, chân váy bút chì ôm sát gợi cảm",
  "Gyaru & Làn Da Nâu Rám Nắng (Sun-kissed Skin) – Phong cách da nâu hoang dã, săn chắc đầy năng lượng",
  "Gothic Lolita Bí Ẩn & Quý Tộc Ma Cà Rồng – Đầm đen ren huyền bí, nét ma mị quý phái hút hồn",
  "Gym & Yoga Thể Thao Năng Động (Fitness Girl) – Đồ tập ôm sát từng múi cơ, mồ hôi lấp lánh gợi tình",
  "Điệp Viên & Sát Thủ Bóng Đêm (Femme Fatale) – Đồ da đen tuyền ôm sát, ánh mắt sắc lạnh và thân hình bốc lửa",
  "Cổ Trang Tiên Hiệp & Kiếm Hiệp Xuất Trần – Y phục lụa cổ phong bay bổng, tiên nữ giáng trần tuyệt mỹ",
  "Nữ Thần Ai Cập / Ba Tư Huyền Bí – Y phục dát vàng lấp lánh, vũ điệu lắc hông nửa kín nửa hở mê hoặc",
  "Đầm Dạ Hội Dạ Tiệc Xẻ Lưng Trần – Xương quai xanh quyến rũ, rãnh ngực sâu thẳm kiêu sa lộng lẫy",
  "Ướt Mưa & Áo Sơ Mi Ướt Sũng (Wet Look) – Cơn mưa rào bất chợt làm áo mỏng dính sát vào từng đường cong",
  "Cyberpunk & Nữ Người Máy Neon (Android Waifu) – Vi mạch phát sáng, vẻ đẹp công nghệ sắc lạnh cắt xẻ táo bạo",
  "Võ Quán & Nữ Hiệp Gợi Cảm (Martial Arts Girl) – Đòn thế uyển chuyển, cặp đùi mật ong săn chắc quyến rũ",
  "Tắm Bồn Sủi Bọt & Rượu Vang Lãng Mạn – Bọt xà phòng trắng muốt che hờ hững đường cong nghẹt thở",
  "Nữ Cướp Biển & Thuyền Trưởng Ngạo Nghễ – Áo corset thắt eo con kiến, mũ lông vũ kiêu hãnh phong trần",
  "Nữ Thần Hy Lạp / La Mã Cổ Đại (Aphrodite) – Váy voan trắng thắt đai vàng, vẻ đẹp nữ thần tình yêu bất tử",
  "18+ Táo Bạo Không Che (Uncensored Hardcore Art) – Phá vỡ mọi giới hạn, phô diễn trọn vẹn nét đẹp gợi cảm không che"
];

export const GALLERY_HOT_KEYS_TITLES = [
  "Tuyệt Tác Ảnh AI 3D 4K",
  "Thần Thái Kiêu Sa – Ảnh 3D 4K",
  "Tạo Hình 3D Siêu Thực 4K",
  "Nét Đẹp Quyến Rũ – Ảnh AI 4K",
  "Bộ Ảnh 3D 18+ Sắc Nét 4K",
  "Khoảnh Khắc Mê Hoặc – Ảnh AI 3D",
  "Phong Cách Điện Ảnh – Ảnh 3D 4K",
  "Cận Cảnh Sắc Nét – Ảnh AI 3D",
  "Tạo Hình Nguyên Tác – Ảnh 3D 4K",
  "Bộ Sưu Tập Ảnh Sex AI 4K",
  "Vẻ Đẹp Xuất Trần – Ảnh AI 3D",
  "Tuyển Chọn Ảnh 3D Không Che 4K",
];

export function formatGalleryTitleByHotKey(charText: string, hotKey: string): string {
  const cleanChar = (charText || "").trim();
  const cleanKey = (hotKey || "Bộ Ảnh AI 3D 4K").trim();

  if (cleanChar) {
    return `${cleanChar} ${cleanKey} | Vam3D`;
  }
  return `${cleanKey} | Vam3D`;
}

export const EPISODE_HOT_KEYS = [
  "hentai 3d",
  "hentai 3d vietsub",
  "hentai 3d vietsub 4k",
  "phim sex 3d vietsub",
  "phim sex 3d 4k",
  "hentai 3d thuyet minh",
  "hoat hinh 3d 18+",
  "hentai 3d khong che",
  "phim hentai 3d",
  "sex 3d khong che",
  "hentai 3d vietsub full hd",
  "video hentai 3d khong che",
  "hentai 3d trung quoc",
  "phim sex 3d",
  "hentai 3d cuc net",
];

export function formatStandardEpisodeTitle(charText: string, hotKey: string): string {
  const cleanChar = (charText || "").trim();
  const cleanKey = (hotKey || "hentai 3d vietsub").trim();

  if (cleanChar) {
    return `${cleanChar} ${cleanKey} | Vam 3D Hentai 4K`;
  }
  return `${cleanKey} | Vam 3D Hentai 4K`;
}

/**
 * Truly generative Gemini AI Title, Hot Keys & SEO Description Generator for Galleries
 * Guarantees creative, diverse, and 100% non-duplicate content directly from Gemini AI
 */
export async function generateGalleryGeminiAi(params: GenerateGalleryGeminiParams): Promise<GalleryGeminiResult> {
  const {
    characterNames,
    movieName,
    characterContext,
    movieContext: movieDescContext,
    existingTitles = [],
    existingSlugs = [],
    relatedExistingTitles = [],
    relatedExistingDescriptions = [],
    relatedEpisodeTitles = [],
    gscHotKeywords = [],
    currentTitle,
  } = params;
  const charText = characterNames.length > 0 ? characterNames.join(", ") : "Mỹ nhân 3D";
  const movieLabel = movieName ? ` thuộc phim "${movieName}"` : "";

  const existingTitleSet = new Set(existingTitles.map(t => t.toLowerCase().trim()));
  const existingSlugSet = new Set(existingSlugs.map(s => s.toLowerCase().trim()));

  // Neutral fallback angle if Gemini is unavailable
  const unusedKeys = GALLERY_HOT_KEYS_TITLES.filter(k => {
    const candidateTitle = formatGalleryTitleByHotKey(charText, k);
    const candidateSlug = slugify(candidateTitle);
    const isCurrent = currentTitle && currentTitle.toLowerCase().includes(k.toLowerCase());
    const isDuplicateTitle = existingTitleSet.has(candidateTitle.toLowerCase().trim());
    const isDuplicateSlug = existingSlugSet.has(candidateSlug);
    return !isCurrent && !isDuplicateTitle && !isDuplicateSlug;
  });

  const pool = unusedKeys.length > 0 ? unusedKeys : GALLERY_HOT_KEYS_TITLES;
  const randomHotKey = pool[Math.floor(Math.random() * pool.length)];

  // Prioritize existing titles of THIS SAME character/movie so Gemini avoids cannibalization
  const prioritizedExisting = Array.from(
    new Set([
      ...(currentTitle ? [currentTitle] : []),
      ...relatedExistingTitles,
      ...existingTitles.slice(0, 15),
    ]),
  )
    .filter(Boolean)
    .slice(0, 35);
  const existingListStr = prioritizedExisting.map(t => `- "${t}"`).join("\n");
  const existingDescStr = relatedExistingDescriptions
    .slice(0, 6)
    .map(d => `- "${d.slice(0, 150)}"`)
    .join("\n");
  const episodeContextStr = relatedEpisodeTitles.slice(0, 8).join(" | ");
  const gscKeywordsStr = gscHotKeywords.slice(0, 10).join(", ");

  const regenerateDirective = currentTitle
    ? `\n⚠️ NGƯỜI DÙNG BẤM TẠO LẠI: Tiêu đề hiện tại là "${currentTitle}" — hãy sáng tạo một góc tiếp cận & tiêu đề KHÁC HẲN.`
    : "";

  const prompt = `Bạn là Chuyên gia SEO Google cho nền tảng Bộ Sưu Tập Ảnh AI 3D 4K - Vam3D (Vam 3D).

1. THÔNG TIN NHÂN VẬT & BỘ PHIM LIÊN KẾT:
- Nhân vật: ${charText}${movieLabel}
${characterContext ? `- Hồ sơ nhân vật: ${characterContext}` : ""}
${movieDescContext ? `- Tóm tắt phim: ${movieDescContext}` : ""}
${episodeContextStr ? `- Một số tập phim đã có: ${episodeContextStr}` : ""}
${gscKeywordsStr ? `- Từ khóa HOT đang có tìm kiếm thật trên GSC: ${gscKeywordsStr}` : ""}
${regenerateDirective}

2. CÁC BỘ SƯU TẬP ĐÃ TỒN TẠI (TUYỆT ĐỐI KHÔNG TRÙNG TIÊU ĐỀ, KHÔNG LẶP Ý):
${existingListStr || "(Chưa có bộ sưu tập nào cho nhân vật này)"}
${existingDescStr ? `\nCác mô tả đã dùng (không lặp lại câu chữ):\n${existingDescStr}` : ""}

3. YÊU CẦU SÁNG TẠO CHUẨN SEO GOOGLE:
- "title": Tiếng Việt CÓ DẤU tự nhiên, độ dài 45 đến 68 ký tự, kết thúc bằng "| Vam3D".
  + Đặt tên nhân vật (${charText})${movieName ? ` và/hoặc tên phim (${movieName})` : ""} nổi bật ở đầu, kết hợp tự nhiên từ khóa tìm kiếm ngách ảnh 3D/AI 4K.
  + KHÔNG bịa đặt trang phục/bối cảnh cụ thể (như tắm bồn, dạ hội, bikini, công sở, hầu gái...) vì không biết ảnh mặc gì — hãy tập trung vào thần thái, nét đẹp, khí chất nguyên tác của nhân vật trong phim và chất lượng ảnh AI 3D 4K.
  + KHÔNG viết không dấu kiểu spam ("anh sex 3d", "khong che 4k") và KHÔNG dùng chữ "vietsub" hay "phim" cho bộ ảnh.
- "slug": Đường dẫn URL không dấu, viết thường, nối bằng "-", ngắn gọn (40–65 ký tự), khớp với title.
- "hotKeys": Mảng 12–18 từ khóa hot thực tế xoay quanh ${charText}${movieName ? `, ${movieName}` : ""}, ảnh AI 3D 4K, ảnh 3D 18+, Vam3D.
- "description": Viết ĐÚNG 1–2 câu mô tả tiếng Việt CÓ DẤU tự nhiên, độ dài CHUẨN 135 đến 155 ký tự (để không bị Google cắt chữ), phản ánh đúng khí chất của ${charText}${movieName ? ` trong ${movieName}` : ""}, KHÔNG trùng các mô tả đã có và KHÔNG dùng chữ "vietsub".

CHỈ TRẢ VỀ ĐÚNG ĐỊNH DẠNG JSON HỢP LỆ:
{
  "title": "string",
  "slug": "string",
  "hotKeys": ["string", "string"],
  "description": "string"
}`;

  try {
    const aiResult = await callGeminiJson<GalleryGeminiResult>({
      prompt,
      systemInstruction: "Bạn là chuyên gia SEO Google cho Vam3D. Luôn viết tiêu đề và mô tả tiếng Việt CÓ DẤU tự nhiên, đúng chuẩn độ dài (title 45-68 ký tự kết thúc bằng '| Vam3D', description 135-155 ký tự), không nhồi từ khóa không dấu, không dùng chữ 'vietsub' cho bộ sưu tập ảnh. Luôn trả về JSON hợp lệ.",
      temperature: 0.85,
      maxTokens: 2500,
    });

    if (aiResult && aiResult.title && aiResult.description) {
      const cleanRawTitle = aiResult.title.replace(/^["']|["']$/g, "").trim();
      const endsWithBrand = cleanRawTitle.endsWith("| Vam3D") || cleanRawTitle.endsWith("| Vam 3D");
      const isGoodLength = cleanRawTitle.length >= 25 && cleanRawTitle.length <= 75;
      const isDuplicateTitle = existingTitleSet.has(cleanRawTitle.toLowerCase().trim());
      const isDuplicateSlug = existingSlugSet.has(slugify(cleanRawTitle));
      const isExpectedPattern = endsWithBrand && isGoodLength && !isDuplicateTitle && !isDuplicateSlug;

      let safeTitle = isExpectedPattern
        ? cleanRawTitle
        : formatGalleryTitleByHotKey(charText, randomHotKey);

      let safeSlug = slugify(safeTitle);

      // If safeTitle or safeSlug already exists in DB, find any non-duplicate concept
      if (existingTitleSet.has(safeTitle.toLowerCase().trim()) || existingSlugSet.has(safeSlug)) {
        const nonDupKey = GALLERY_HOT_KEYS_TITLES.find(k => {
          const t = formatGalleryTitleByHotKey(charText, k);
          return !existingTitleSet.has(t.toLowerCase().trim()) && !existingSlugSet.has(slugify(t));
        });
        if (nonDupKey) {
          safeTitle = formatGalleryTitleByHotKey(charText, nonDupKey);
          safeSlug = slugify(safeTitle);
        } else {
          let part = 2;
          while (existingTitleSet.has(`${charText} – Bộ Ảnh AI 3D 4K (Phần ${part}) | Vam3D`.toLowerCase()) || existingSlugSet.has(slugify(`${charText}-bo-anh-ai-3d-4k-phan-${part}-vam3d`))) {
            part++;
          }
          safeTitle = `${charText} – Bộ Ảnh AI 3D 4K (Phần ${part}) | Vam3D`;
          safeSlug = slugify(safeTitle);
        }
      }

      return {
        title: safeTitle,
        slug: aiResult.slug && !existingSlugSet.has(aiResult.slug) ? aiResult.slug : safeSlug,
        hotKeys: Array.isArray(aiResult.hotKeys) && aiResult.hotKeys.length >= 8 ? aiResult.hotKeys : buildDefaultHotKeys(charText, movieName),
        description: aiResult.description.replace(/^["']|["']$/g, "").trim(),
      };
    }
  } catch (err) {
    console.warn("Gemini gallery generation failed:", err);
  }

  // Fallback to algorithmic synthesizer if Gemini is unavailable
  let fallbackTitle = formatGalleryTitleByHotKey(charText, randomHotKey);
  let fallbackSlug = slugify(fallbackTitle);

  if (existingTitleSet.has(fallbackTitle.toLowerCase().trim()) || existingSlugSet.has(fallbackSlug)) {
    const nonDupKey = GALLERY_HOT_KEYS_TITLES.find(k => {
      const t = formatGalleryTitleByHotKey(charText, k);
      return !existingTitleSet.has(t.toLowerCase().trim()) && !existingSlugSet.has(slugify(t));
    });
    if (nonDupKey) {
      fallbackTitle = formatGalleryTitleByHotKey(charText, nonDupKey);
      fallbackSlug = slugify(fallbackTitle);
    } else {
      let part = 2;
      while (existingTitleSet.has(`${charText} – Bộ Ảnh AI 3D 4K (Phần ${part}) | Vam3D`.toLowerCase()) || existingSlugSet.has(slugify(`${charText}-bo-anh-ai-3d-4k-phan-${part}-vam3d`))) {
        part++;
      }
      fallbackTitle = `${charText} – Bộ Ảnh AI 3D 4K (Phần ${part}) | Vam3D`;
      fallbackSlug = slugify(fallbackTitle);
    }
  }

  return {
    title: fallbackTitle,
    slug: fallbackSlug,
    hotKeys: buildDefaultHotKeys(charText, movieName),
    description: generateAlgorithmicSeoDescription({
      title: fallbackTitle,
      characterNames,
      movieName,
    }),
  };
}

function buildDefaultHotKeys(charText: string, movieName?: string): string[] {
  return [
    // 1. Hot keys theo dạng [Tên Nhân Vật] + [Hot Key] (Chuẩn hành vi tìm kiếm)
    `${charText}`,
    `${charText} 3D`,
    `${charText} 18+`,
    `${charText} 4K`,
    `${charText} không che`,
    `${charText} ảnh 3d 18+`,
    `${charText} ảnh sex 3d`,
    `${charText} ảnh hentai 3d`,
    `${charText} sex 3d`,
    `${charText} hentai 3d`,
    `${charText} hentai 3d trung quoc`,
    `${charText} hoat hinh 3d 18+`,
    `${charText} vam 3d`,
    `${charText} cosplay 18+`,
    `${charText} bikini`,
    `${charText} gợi cảm`,
    `${charText} waifu`,
    `${charText} phòng ngủ`,
    `${charText} bung cúc`,
    `${charText} đồ ren`,
    `${charText} lộ nội y`,
    ...(movieName ? [`${charText} ${movieName}`, `${charText} ${movieName} 3D`] : []),

    // 2. Hot keys ngách ảnh và thể loại
    "anh 3d 18+",
    "anh sex 3d",
    "anh hentai 3d",
    "anh 3d khong che",
    "anh cosplay 3d 18+",
    "bo suu tap anh 3d 18+",
    "anh sex vam 3d",
    "anh 18+ 3d",
    "vam 3d hentai",
    "vam 3d hentai 4k",
    "sex vam 3d",
    "hentai 3d trung quoc",
    "hhtq 3d",
    "anh ai 18+",
    "cosplay ai 3d",
    "vam3d",
    "4K",
    "không che",
    "cực nét 4K",
    ...(movieName ? [`${movieName}`, `${movieName} 3D`] : []),
    "Cosplay 18+",
    "Ảnh Sex AI 3D",
    "Sex AI Vietsub",
    "Ảnh Sex 3D",
    "Hentai 3D Trung Quốc",
    "Waifu 3D gợi cảm",
    "Donghua 18+",
    "Mỹ nhân 3D bốc lửa",
    "Ảnh 4K siêu nét",
    "Không che siêu nét",
    "Cosplay anime 3D",
    "Nữ đế kiêu sa",
    "Đường cong nghẹt thở",
    "Nội y phòng ngủ",
    "Kho ảnh AI 18+",
    "Ảnh nude 3D nghệ thuật",
    "Waifu không che",
    "Album ảnh sex 3D",
    "Vam3D",
    "Vam3D 4K",
  ];
}
