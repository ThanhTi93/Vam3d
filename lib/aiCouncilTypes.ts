/**
 * Client-safe types & agent profile constants for AI Council.
 * Kept separate from `lib/aiCouncil.ts` so Client Components never pull server-only DB/Gemini code.
 */

export type AiAgentId = "seo" | "ads" | "content" | "chairman";

export interface AiAgentProfile {
  id: AiAgentId;
  name: string;
  roleTitle: string;
  handle: string;
  badgeColor: string;
  specialty: string;
  description: string;
}

export const AI_COUNCIL_AGENTS: Record<AiAgentId, AiAgentProfile> = {
  seo: {
    id: "seo",
    name: "Trần Minh Quân",
    roleTitle: "Giám đốc SEO & Tăng trưởng Traffic",
    handle: "@SEO_Master",
    badgeColor: "emerald",
    specialty: "Google Core Update, Từ khóa ngách 3D, Schema Video/Gallery, Index tốc độ cao",
    description:
      "Chuyên quét Google Trends & Search Suggest mỗi ngày, phát hiện từ khóa Hentai 3D / Hoạt hình 3D đang bùng nổ và đối chiếu độ phủ từ khóa của Vam3D.",
  },
  ads: {
    id: "ads",
    name: "Lê Hoàng Vũ",
    roleTitle: "Giám đốc Quảng cáo & Tối ưu CPM",
    handle: "@AdOps_Director",
    badgeColor: "amber",
    specialty: "Adsterra CPM/CTR, Social Bar, Banner 300x250, Anti-Adblock, Tối ưu RPM",
    description:
      "Chuyên theo dõi diễn đàn Publisher quốc tế, cập nhật benchmark CPM Adsterra mới nhất và tinh chỉnh vị trí đặt quảng cáo để tối đa hóa doanh thu.",
  },
  content: {
    id: "content",
    name: "Nguyễn Bảo Ngọc",
    roleTitle: "Giám đốc Nội dung 3D & Chuyển đổi VIP",
    handle: "@Content_VIP_Lead",
    badgeColor: "pink",
    specialty: "Xu hướng Donghua 3D, AI Gallery 4K, Giữ chân người xem & Nâng cấp VAM PREMIUM",
    description:
      "Chuyên săn lùng các nhân vật nữ 3D đang hot trên Douyin/Weibo/TikTok, bảo vệ trải nghiệm người xem và tối ưu tỷ lệ chuyển đổi tài khoản VIP.",
  },
  chairman: {
    id: "chairman",
    name: "Trương Gia Khiêm",
    roleTitle: "Chủ tịch Hội đồng & Tổng Điều phối AI",
    handle: "@Chief_Strategist",
    badgeColor: "violet",
    specialty: "Tổng hợp đa chiều, Cân bằng SEO - Quảng cáo - VIP, Quản trị Bộ nhớ Tự học",
    description:
      "Chủ trì phiên họp hàng ngày, phân xử mâu thuẫn giữa đội Quảng cáo và đội Trải nghiệm/SEO, đúc kết bài học vào Bộ nhớ Tự học và giao việc cho Admin.",
  },
};

export interface AiKnowledgeItem {
  id: string;
  createdAt: string;
  agentId: AiAgentId;
  category: "SEO & Google" | "Adsterra & CPM" | "Nội dung & Nhân vật 3D" | "Chuyển đổi VIP & UX";
  title: string;
  internetFinding: string;
  internalComparison: string;
  solutionProposed: string;
  status: "learning" | "applied" | "verified_effective";
  confidenceScore: number;
  sources: string[];
}

export interface AiDebateMessage {
  id: string;
  agentId: AiAgentId;
  agentName: string;
  roleTitle: string;
  timestamp: string;
  internetInsight: string;
  internalBenchmark: string;
  debateArgument: string;
  proposedSolution: string;
  referencedSources: string[];
}

export interface AiActionTask {
  id: string;
  title: string;
  department: "SEO" | "ADS" | "CONTENT" | "VIP" | "SYSTEM";
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  expectedImpact: string;
  executionSteps: string;
  completed: boolean;
}

export interface InternalWebsiteSnapshot {
  dateStr: string;
  totalMovies: number;
  totalEpisodes: number;
  totalGalleries: number;
  totalViews: number;
  sevenDaysClicks: number;
  todayClicks: number;
  mobileSharePct: number;
  organicSharePct: number;
  directSharePct: number;
  adsterraCpm: number;
  adsterraCtr: number;
  adsterraImpressions7d: number;
  adsterraRevenue7d: number;
  vipUsersCount: number;
  totalAccounts: number;
  topMovies: { name: string; views: number; episodesCount: number }[];
  topCharacters: string[];
  moviesMissingSeoCount: number;
  moviesWithoutEpisodesCount: number;
  topSearchKeywordsInternal: string[];
}

export interface LiveInternetSignals {
  scannedAt: string;
  googleRisingKeywords: string[];
  characterSearchTrends: string[];
  webSources: { title: string; uri: string }[];
  usedLiveGrounding: boolean;
}

export interface AiCouncilSession {
  id: string;
  createdAt: string;
  dateKey: string;
  topic: string;
  isCustomTopic: boolean;
  internetSignals: LiveInternetSignals;
  internalSnapshot: InternalWebsiteSnapshot;
  debateMessages: AiDebateMessage[];
  executiveSummary: string;
  actionTasks: AiActionTask[];
  newKnowledgeIds: string[];
}
