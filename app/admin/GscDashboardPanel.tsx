"use client";

import React, { useState, useEffect, useMemo, useTransition } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  KeyRound,
  Link2,
  Link2Off,
  Loader2,
  MousePointerClick,
  RefreshCw,
  Search,
  Settings2,
  Sparkles,
  Target,
  TrendingUp,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  disconnectGscAction,
  fetchGscDashboardAction,
  getGscStatusAction,
  saveGscConfigAction,
} from "./actions";
import type { GscDashboardData, GscStatusInfo } from "@/lib/seo/gsc-client";

interface GscDashboardPanelProps {
  showToast: (msg: string, type?: "success" | "error") => void;
}

export default function GscDashboardPanel({ showToast }: GscDashboardPanelProps) {
  const [isPending, startTransition] = useTransition();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [status, setStatus] = useState<GscStatusInfo | null>(null);
  const [dashboard, setDashboard] = useState<GscDashboardData | null>(null);
  const [periodDays, setPeriodDays] = useState<7 | 28 | 90>(28);
  const [showConfigForm, setShowConfigForm] = useState(false);

  // Config Form state
  const [authTab, setAuthTab] = useState<"service_account" | "oauth">("service_account");
  const [siteUrlInput, setSiteUrlInput] = useState("sc-domain:vam3dhentai.online");
  const [serviceAccountJson, setServiceAccountJson] = useState("");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [refreshToken, setRefreshToken] = useState("");
  const [configError, setConfigError] = useState<string | null>(null);

  // Table view & filter
  const [dataView, setDataView] = useState<"opportunities" | "queries" | "pages">("opportunities");
  const [searchFilter, setSearchFilter] = useState("");

  const loadAll = async (days: 7 | 28 | 90 = periodDays, silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);

    try {
      const statusRes = await getGscStatusAction();
      if (statusRes.success && statusRes.status) {
        setStatus(statusRes.status);
        setSiteUrlInput(statusRes.status.siteUrl || "sc-domain:vam3dhentai.online");

        if (statusRes.status.connected) {
          const dashRes = await fetchGscDashboardAction(days);
          if (dashRes.success && dashRes.data) {
            setDashboard(dashRes.data);
          } else {
            showToast(dashRes.error || "Không thể tải dữ liệu GSC", "error");
          }
        } else {
          setDashboard(null);
          setShowConfigForm(true);
        }
      }
    } catch (err: any) {
      showToast(err?.message || "Lỗi kết nối GSC", "error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAll(periodDays);
  }, []);

  const handleChangePeriod = (nextDays: 7 | 28 | 90) => {
    setPeriodDays(nextDays);
    if (status?.connected) {
      loadAll(nextDays, true);
    }
  };

  const handleSaveConfig = () => {
    setConfigError(null);
    startTransition(async () => {
      const res = await saveGscConfigAction(
        authTab === "service_account"
          ? { siteUrl: siteUrlInput, serviceAccountJson }
          : { siteUrl: siteUrlInput, clientId, clientSecret, refreshToken },
      );

      if (res.success && res.status) {
        setStatus(res.status);
        setServiceAccountJson("");
        setClientSecret("");
        setRefreshToken("");
        setShowConfigForm(false);
        showToast("Kết nối Google Search Console thành công!", "success");
        await loadAll(periodDays, true);
      } else {
        setConfigError(res.error || "Không thể kết nối GSC");
        showToast(res.error || "Kết nối GSC thất bại", "error");
      }
    });
  };

  const handleDisconnect = () => {
    if (!confirm("Bạn có chắc muốn ngắt kết nối Google Search Console khỏi Admin?")) return;
    startTransition(async () => {
      const res = await disconnectGscAction();
      if (res.success) {
        setStatus({ connected: false, source: "none", siteUrl: "sc-domain:vam3dhentai.online" });
        setDashboard(null);
        setShowConfigForm(true);
        showToast("Đã ngắt kết nối GSC", "success");
      } else {
        showToast(res.error || "Lỗi ngắt kết nối", "error");
      }
    });
  };

  const filteredQueries = useMemo(() => {
    const list = dashboard?.topQueries || [];
    if (!searchFilter.trim()) return list;
    const q = searchFilter.toLowerCase().trim();
    return list.filter((row) => row.query.toLowerCase().includes(q));
  }, [dashboard?.topQueries, searchFilter]);

  const filteredPages = useMemo(() => {
    const list = dashboard?.topPages || [];
    if (!searchFilter.trim()) return list;
    const q = searchFilter.toLowerCase().trim();
    return list.filter((row) => row.page.toLowerCase().includes(q));
  }, [dashboard?.topPages, searchFilter]);

  const maxDailyImpressions = useMemo(() => {
    const list = dashboard?.dailyTrend || [];
    return Math.max(1, ...list.map((d) => d.impressions));
  }, [dashboard?.dailyTrend]);

  const renderDelta = (pct: number | null) => {
    if (pct === null) return null;
    const isUp = pct >= 0;
    return (
      <span
        className={`inline-flex items-center gap-0.5 text-[11px] font-bold px-1.5 py-0.5 rounded ${
          isUp
            ? "bg-emerald-500/15 text-emerald-400"
            : "bg-red-500/15 text-red-400"
        }`}
      >
        {isUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
        {isUp ? "+" : ""}
        {pct}%
      </span>
    );
  };

  if (loading) {
    return (
      <div className="bg-[#131520] border border-white/10 rounded-xl p-10 flex items-center justify-center gap-3 text-gray-400 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-orange-400" />
        Đang kiểm tra kết nối Google Search Console...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* ─── TOP CONNECTION STATUS BAR ─── */}
      <div className="bg-[#131520] border border-white/10 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              status?.connected
                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                : "bg-amber-500/15 border-amber-500/30 text-amber-400"
            }`}
          >
            {status?.connected ? <Link2 className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-white">
                Google Search Console Live API
              </h3>
              {status?.connected ? (
                <Badge className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px]">
                  Đã kết nối ({status.authMode === "service_account" ? "Service Account" : "OAuth2"})
                </Badge>
              ) : (
                <Badge className="bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px]">
                  Chưa kết nối
                </Badge>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              {status?.connected ? (
                <>
                  Thuộc tính: <code className="text-orange-300">{status.siteUrl}</code>
                  {status.serviceAccountEmail && (
                    <>
                      {" "}• Email: <code className="text-gray-300">{status.serviceAccountEmail}</code>
                    </>
                  )}
                </>
              ) : (
                "Kết nối trực tiếp bằng Google Cloud Service Account JSON (giống ai-marketing-os) để theo dõi từ khóa, trang đích & lập kế hoạch SEO tự động."
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {status?.connected && (
            <>
              <div className="flex items-center bg-[#090a0f] border border-white/10 rounded-lg p-0.5">
                {([7, 28, 90] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleChangePeriod(d)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                      periodDays === d
                        ? "bg-orange-600 text-white"
                        : "text-gray-400 hover:text-white"
                    }`}
                  >
                    {d}N
                  </button>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={refreshing}
                onClick={() => loadAll(periodDays, true)}
                className="bg-white/5 border-white/10 text-gray-200 hover:text-white h-8 text-xs cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 mr-1 ${refreshing ? "animate-spin" : ""}`} />
                Làm mới
              </Button>
            </>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowConfigForm((v) => !v)}
            className="bg-white/5 border-white/10 text-gray-200 hover:text-white h-8 text-xs cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5 mr-1" />
            {showConfigForm ? "Ẩn cấu hình" : status?.connected ? "Đổi kết nối" : "Cấu hình GSC"}
          </Button>
          {status?.connected && status.source === "db" && (
            <Button
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={handleDisconnect}
              className="bg-red-500/10 border-red-500/20 text-red-400 hover:bg-red-500/20 h-8 text-xs cursor-pointer"
            >
              <Link2Off className="w-3.5 h-3.5 mr-1" />
              Ngắt
            </Button>
          )}
        </div>
      </div>

      {/* ─── CONFIG / CONNECT FORM ─── */}
      {showConfigForm && (
        <div className="bg-[#131520] border border-orange-500/25 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-orange-400" />
                Thiết lập kết nối Google Search Console
              </h4>
              <p className="text-xs text-gray-400 mt-0.5">
                Thông tin được mã hóa AES-256-GCM trước khi lưu vào DB — tuyệt đối không lộ ra trình duyệt.
              </p>
            </div>
            <div className="flex gap-1 bg-[#090a0f] p-1 rounded-lg border border-white/10 self-start">
              <button
                type="button"
                onClick={() => setAuthTab("service_account")}
                className={`px-3 py-1 rounded text-xs font-bold cursor-pointer ${
                  authTab === "service_account"
                    ? "bg-orange-600 text-white"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                Service Account JSON (Khuyên dùng)
              </button>
              <button
                type="button"
                onClick={() => setAuthTab("oauth")}
                className={`px-3 py-1 rounded text-xs font-bold cursor-pointer ${
                  authTab === "oauth"
                    ? "bg-orange-600 text-white"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                OAuth2 Refresh Token
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">
                Thuộc tính GSC (Site URL)
              </label>
              <Input
                value={siteUrlInput}
                onChange={(e) => setSiteUrlInput(e.target.value)}
                placeholder="sc-domain:vam3dhentai.online hoặc https://www.vam3dhentai.online/"
                className="bg-[#090a0f] border-white/10 text-xs text-white h-9"
              />
              <p className="text-[11px] text-gray-400 mt-1">
                Nếu GSC của bạn là loại Miền (Domain property) hãy giữ nguyên <code className="text-orange-300">sc-domain:vam3dhentai.online</code>.
              </p>
            </div>

            {authTab === "service_account" ? (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-300">
                  Nội dung file Service Account JSON (dán nguyên văn file `.json` từ Google Cloud)
                </label>
                <Textarea
                  value={serviceAccountJson}
                  onChange={(e) => setServiceAccountJson(e.target.value)}
                  rows={6}
                  placeholder={'{\n  "type": "service_account",\n  "project_id": "...",\n  "private_key": "-----BEGIN PRIVATE KEY-----\\n...",\n  "client_email": "gsc-bot@your-project.iam.gserviceaccount.com"\n}'}
                  className="bg-[#090a0f] border-white/10 text-xs font-mono text-gray-200"
                />
                <div className="bg-[#090a0f]/80 border border-white/5 rounded-lg p-3 text-[11px] text-gray-400 space-y-1">
                  <p className="font-bold text-gray-200">Hướng dẫn nhanh (chỉ làm 1 lần, dùng vĩnh viễn):</p>
                  <p>1. Bạn có thể dùng lại luôn file Service Account JSON đã tạo bên dự án <strong>ai-marketing-os</strong>.</p>
                  <p>2. Vào <strong>Google Search Console → Cài đặt → Người dùng và quyền → Thêm người dùng</strong> → dán <code className="text-emerald-300">client_email</code> của Service Account (quyền <em>Bị hạn chế</em> hoặc <em>Đầy đủ</em>).</p>
                  <p>3. Dán nguyên nội dung file JSON vào ô trên rồi bấm <strong>Lưu & Kiểm tra kết nối</strong>.</p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">Client ID</label>
                  <Input
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder="xxxx.apps.googleusercontent.com"
                    className="bg-[#090a0f] border-white/10 text-xs text-white h-9"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">Client Secret</label>
                  <Input
                    type="password"
                    value={clientSecret}
                    onChange={(e) => setClientSecret(e.target.value)}
                    placeholder="GOCSPX-..."
                    className="bg-[#090a0f] border-white/10 text-xs text-white h-9"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">Refresh Token</label>
                  <Input
                    type="password"
                    value={refreshToken}
                    onChange={(e) => setRefreshToken(e.target.value)}
                    placeholder="1//0..."
                    className="bg-[#090a0f] border-white/10 text-xs text-white h-9"
                  />
                </div>
              </div>
            )}

            {configError && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-xs text-red-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{configError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button
                onClick={handleSaveConfig}
                disabled={isPending}
                className="bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs h-9 px-4 cursor-pointer"
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Đang xác thực với Google...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                    Lưu & Kiểm tra kết nối
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ─── DASHBOARD ERROR NOTICE ─── */}
      {dashboard?.error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-xs text-red-300 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
          <div>
            <p className="font-bold text-red-200">Không thể kéo dữ liệu GSC:</p>
            <p className="mt-0.5">{dashboard.error}</p>
          </div>
        </div>
      )}

      {/* ─── LIVE GSC METRICS DASHBOARD ─── */}
      {status?.connected && dashboard && !dashboard.error && (
        <div className="space-y-5">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#131520] border border-white/10 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span className="flex items-center gap-1.5 font-semibold">
                  <MousePointerClick className="w-3.5 h-3.5 text-blue-400" /> Tổng Lượt Nhấp
                </span>
                {renderDelta(dashboard.summary.clicksDeltaPct)}
              </div>
              <p className="text-2xl font-black text-white mt-2">
                {dashboard.summary.totalClicks.toLocaleString("vi-VN")}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">
                {dashboard.startDate} → {dashboard.endDate}
              </p>
            </div>

            <div className="bg-[#131520] border border-white/10 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Eye className="w-3.5 h-3.5 text-purple-400" /> Tổng Hiển Thị
                </span>
                {renderDelta(dashboard.summary.impressionsDeltaPct)}
              </div>
              <p className="text-2xl font-black text-white mt-2">
                {dashboard.summary.totalImpressions.toLocaleString("vi-VN")}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">
                {dashboard.summary.prevImpressions !== null
                  ? `Kỳ trước: ${dashboard.summary.prevImpressions.toLocaleString("vi-VN")}`
                  : `${dashboard.periodDays} ngày qua`}
              </p>
            </div>

            <div className="bg-[#131520] border border-white/10 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span className="flex items-center gap-1.5 font-semibold">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> CTR Trung Bình
                </span>
              </div>
              <p className="text-2xl font-black text-emerald-400 mt-2">
                {dashboard.summary.avgCtr}%
              </p>
              <p className="text-[11px] text-gray-400 mt-1">
                Tỷ lệ nhấp chuột tự nhiên
              </p>
            </div>

            <div className="bg-[#131520] border border-white/10 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Target className="w-3.5 h-3.5 text-orange-400" /> Vị Trí Trung Bình
                </span>
              </div>
              <p className="text-2xl font-black text-orange-400 mt-2">
                {dashboard.summary.avgPosition}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">
                Số càng nhỏ thứ hạng càng cao
              </p>
            </div>
          </div>

          {/* Sitemaps Live Status */}
          {dashboard.sitemaps.length > 0 && (
            <div className="bg-[#131520] border border-white/10 rounded-xl p-4 space-y-2.5">
              <h4 className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                <FileCode2 className="w-4 h-4 text-orange-400" />
                Trạng thái Sitemap trên GSC ({dashboard.sitemaps.length})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {dashboard.sitemaps.map((sm) => (
                  <div
                    key={sm.path}
                    className="bg-[#090a0f] border border-white/5 rounded-lg p-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <a
                        href={sm.path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-orange-300 hover:underline font-mono truncate block"
                      >
                        {sm.path}
                      </a>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Khám phá: <strong className="text-white">{sm.submittedUrls}</strong> URL
                        {sm.lastDownloaded && (
                          <> • Đọc lần cuối: {sm.lastDownloaded.slice(0, 10)}</>
                        )}
                      </p>
                    </div>
                    {sm.errors > 0 ? (
                      <Badge className="bg-red-500/20 text-red-300 border border-red-500/30 shrink-0">
                        {sm.errors} lỗi
                      </Badge>
                    ) : (
                      <Badge className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                        OK
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Daily Trend Chart */}
          {dashboard.dailyTrend.length > 0 && (
            <div className="bg-[#131520] border border-white/10 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-blue-400" />
                  Biểu đồ Hiển thị & Lượt nhấp theo ngày ({dashboard.dailyTrend.length} ngày)
                </h4>
                <div className="flex items-center gap-3 text-[11px] text-gray-400">
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-purple-500/50 inline-block" /> Hiển thị
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-blue-500 inline-block" /> Lượt nhấp
                  </span>
                </div>
              </div>
              <div className="h-32 flex items-end gap-1 pt-2 overflow-x-auto">
                {dashboard.dailyTrend.map((day) => {
                  const impH = Math.max(4, Math.round((day.impressions / maxDailyImpressions) * 100));
                  const clkH = Math.max(2, Math.round((day.clicks / maxDailyImpressions) * 100));
                  return (
                    <div
                      key={day.date}
                      title={`${day.date} | Nhấp: ${day.clicks} | Hiển thị: ${day.impressions} | CTR: ${day.ctr}% | Vị trí: ${day.position}`}
                      className="flex-1 min-w-[8px] h-full flex flex-col justify-end items-center group relative"
                    >
                      <div
                        className="w-full bg-purple-500/35 group-hover:bg-purple-500/60 rounded-t transition-all relative flex items-end"
                        style={{ height: `${impH}%` }}
                      >
                        <div
                          className="w-full bg-blue-500 group-hover:bg-blue-400 rounded-t transition-all"
                          style={{ height: `${Math.min(100, Math.round((clkH / impH) * 100))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between text-[10px] text-gray-400 font-mono">
                <span>{dashboard.dailyTrend[0]?.date}</span>
                <span>{dashboard.dailyTrend[dashboard.dailyTrend.length - 1]?.date}</span>
              </div>
            </div>
          )}

          {/* 3 Data Sub-views */}
          <div className="bg-[#131520] border border-white/10 rounded-xl p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setDataView("opportunities")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                    dataView === "opportunities"
                      ? "bg-orange-600 text-white"
                      : "bg-white/5 text-gray-300 hover:bg-white/10"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Kế Hoạch Đẩy Top ({dashboard.quickWins.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDataView("queries")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                    dataView === "queries"
                      ? "bg-blue-600 text-white"
                      : "bg-white/5 text-gray-300 hover:bg-white/10"
                  }`}
                >
                  Top Từ Khóa ({dashboard.topQueries.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDataView("pages")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                    dataView === "pages"
                      ? "bg-emerald-600 text-white"
                      : "bg-white/5 text-gray-300 hover:bg-white/10"
                  }`}
                >
                  Top Trang Đích ({dashboard.topPages.length})
                </button>
              </div>

              {dataView !== "opportunities" && (
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-gray-400" />
                  <Input
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder={dataView === "queries" ? "Lọc từ khóa..." : "Lọc đường dẫn URL..."}
                    className="pl-8 bg-[#090a0f] border-white/10 text-xs text-white h-8"
                  />
                </div>
              )}
            </div>

            {/* VIEW 1: OPPORTUNITIES / ACTION PLAN */}
            {dataView === "opportunities" && (
              <div className="space-y-4">
                <div className="bg-orange-500/10 border border-orange-500/20 rounded-lg p-3 text-xs text-orange-200">
                  <strong>Gợi ý kế hoạch SEO tự động:</strong> Các từ khóa dưới đây đang nằm ở <strong>vị trí 4 – 25</strong> (cuối trang 1 & trang 2) nhưng có lượng tìm kiếm thật. Chỉ cần tối ưu tiêu đề, mô tả, thêm tập/bộ sưu tập và link nội bộ cho đúng trang đích là dễ lên Top 1–3 nhất.
                </div>

                {dashboard.quickWins.length === 0 ? (
                  <p className="text-xs text-gray-400 py-6 text-center">
                    Chưa có từ khóa nào ở nhóm vị trí 4–25 trong {dashboard.periodDays} ngày qua.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="text-[11px] text-gray-400 uppercase border-b border-white/10">
                        <tr>
                          <th className="py-2 pr-3">Từ khóa tiềm năng</th>
                          <th className="py-2 px-2 text-right">Hiển thị</th>
                          <th className="py-2 px-2 text-right">Nhấp</th>
                          <th className="py-2 px-2 text-right">CTR</th>
                          <th className="py-2 px-2 text-right">Vị trí</th>
                          <th className="py-2 pl-3">Hành động đề xuất</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {dashboard.quickWins.map((row) => (
                          <tr key={row.query} className="hover:bg-white/[0.02]">
                            <td className="py-2.5 pr-3 font-semibold text-white">{row.query}</td>
                            <td className="py-2.5 px-2 text-right text-purple-300 font-mono">
                              {row.impressions.toLocaleString("vi-VN")}
                            </td>
                            <td className="py-2.5 px-2 text-right text-blue-300 font-mono">
                              {row.clicks.toLocaleString("vi-VN")}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono text-gray-300">
                              {row.ctr}%
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-bold text-amber-400">
                              {row.position}
                            </td>
                            <td className="py-2.5 pl-3 text-[11px] text-gray-300">
                              {row.position <= 10 && row.ctr < 12
                                ? "Đã ở Trang 1 nhưng CTR thấp → Tối ưu lại Title & Meta Description hấp dẫn hơn"
                                : row.position <= 15
                                  ? "Sát Trang 1 → Thêm nội dung mới & đổ Internal Link về trang đích"
                                  : "Trang 2–3 → Tạo bộ sưu tập / tập phim thật khớp từ khóa này"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* VIEW 2: ALL TOP QUERIES */}
            {dataView === "queries" && (
              <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] text-gray-400 uppercase border-b border-white/10 sticky top-0 bg-[#131520]">
                    <tr>
                      <th className="py-2 pr-3">Cụm từ tìm kiếm</th>
                      <th className="py-2 px-2 text-right">Lượt nhấp</th>
                      <th className="py-2 px-2 text-right">Hiển thị</th>
                      <th className="py-2 px-2 text-right">CTR</th>
                      <th className="py-2 pl-2 text-right">Vị trí</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredQueries.map((row) => (
                      <tr key={row.query} className="hover:bg-white/[0.02]">
                        <td className="py-2 pr-3 font-medium text-gray-100">{row.query}</td>
                        <td className="py-2 px-2 text-right font-mono text-blue-300 font-bold">
                          {row.clicks.toLocaleString("vi-VN")}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-gray-300">
                          {row.impressions.toLocaleString("vi-VN")}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-emerald-400">
                          {row.ctr}%
                        </td>
                        <td className="py-2 pl-2 text-right font-mono text-amber-300">
                          {row.position}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* VIEW 3: TOP PAGES */}
            {dataView === "pages" && (
              <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] text-gray-400 uppercase border-b border-white/10 sticky top-0 bg-[#131520]">
                    <tr>
                      <th className="py-2 pr-3">Trang đích (URL)</th>
                      <th className="py-2 px-2 text-right">Lượt nhấp</th>
                      <th className="py-2 px-2 text-right">Hiển thị</th>
                      <th className="py-2 px-2 text-right">CTR</th>
                      <th className="py-2 pl-2 text-right">Vị trí</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredPages.map((row) => (
                      <tr key={row.page} className="hover:bg-white/[0.02]">
                        <td className="py-2 pr-3 font-mono text-[11px]">
                          <a
                            href={row.page}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-orange-300 hover:underline inline-flex items-center gap-1 break-all"
                          >
                            <span>{row.page.replace(/^https?:\/\/(www\.)?vam3dhentai\.online/i, "") || "/"}</span>
                            <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                          </a>
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-blue-300 font-bold">
                          {row.clicks.toLocaleString("vi-VN")}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-gray-300">
                          {row.impressions.toLocaleString("vi-VN")}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-emerald-400">
                          {row.ctr}%
                        </td>
                        <td className="py-2 pl-2 text-right font-mono text-amber-300">
                          {row.position}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
