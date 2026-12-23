"use client";

import React, { useEffect, useState } from "react";
import {
  Sparkles,
  RefreshCw,
  Save,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  RotateCcw,
  Zap,
  Info,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  getGeminiSettingsAction,
  saveGeminiSettingsAction,
  testGeminiModelAction,
  resetGeminiUsageAction,
} from "./actions";
import type {
  GeminiModelInfo,
  GeminiModelConfig,
  GeminiDailyUsage,
} from "@/lib/gemini";

interface SettingsTabProps {
  showToast: (msg: string, type?: "success" | "error") => void;
}

export default function SettingsTab({ showToast }: SettingsTabProps) {
  const [loading, setLoading] = useState(true);
  const [refreshingList, setRefreshingList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [testingModel, setTestingModel] = useState<string | null>(null);

  const [configured, setConfigured] = useState(false);
  const [models, setModels] = useState<GeminiModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState("gemini-3.5-flash-lite");
  const [dailyLimits, setDailyLimits] = useState<Record<string, number>>({});
  const [usage, setUsage] = useState<GeminiDailyUsage | null>(null);
  const [testMessages, setTestMessages] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const [dirty, setDirty] = useState(false);

  const loadSettings = async (fetchLive = true) => {
    if (fetchLive) setRefreshingList(true);
    try {
      const res = await getGeminiSettingsAction(fetchLive);
      if (res.success && res.config) {
        setConfigured(Boolean(res.configured));
        setModels(res.models || []);
        setSelectedModel(res.config.selectedModel);
        setDailyLimits(res.config.dailyLimits || {});
        setUsage(res.usage || null);
        setDirty(false);
      } else {
        showToast(res.error || "Không tải được cấu hình AI", "error");
      }
    } catch {
      showToast("Lỗi khi tải cấu hình AI", "error");
    } finally {
      setLoading(false);
      setRefreshingList(false);
    }
  };

  useEffect(() => {
    loadSettings(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectModel = (modelId: string) => {
    setSelectedModel(modelId);
    setDirty(true);
  };

  const handleLimitChange = (modelId: string, rawVal: string) => {
    const parsed = Math.max(0, Math.min(1_000_000, Number(rawVal) || 0));
    setDailyLimits((prev) => ({ ...prev, [modelId]: parsed }));
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: GeminiModelConfig = {
        selectedModel,
        dailyLimits,
      };
      const res = await saveGeminiSettingsAction(payload);
      if (res.success && res.config) {
        setSelectedModel(res.config.selectedModel);
        setDailyLimits(res.config.dailyLimits);
        setDirty(false);
        showToast(`Đã lưu model mặc định: ${res.config.selectedModel}`);
      } else {
        showToast(res.error || "Lỗi lưu cấu hình AI", "error");
      }
    } catch {
      showToast("Không thể lưu cấu hình AI", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleTestModel = async (modelId: string) => {
    setTestingModel(modelId);
    try {
      const res = await testGeminiModelAction(modelId);
      if (res.success && res.result) {
        setTestMessages((prev) => ({
          ...prev,
          [modelId]: { ok: res.result!.ok, msg: res.result!.message },
        }));
        if (res.usage) setUsage(res.usage);
        showToast(
          `${modelId}: ${res.result.message}`,
          res.result.ok ? "success" : "error"
        );
      } else {
        showToast(res.error || "Kiểm tra thất bại", "error");
      }
    } catch {
      showToast("Lỗi kết nối khi kiểm tra model", "error");
    } finally {
      setTestingModel(null);
    }
  };

  const handleResetUsage = async () => {
    setResetting(true);
    try {
      const res = await resetGeminiUsageAction();
      if (res.success && res.usage) {
        setUsage(res.usage);
        setTestMessages({});
        showToast("Đã đặt lại bộ đếm lượt dùng hôm nay về 0!");
      } else {
        showToast(res.error || "Không thể reset bộ đếm", "error");
      }
    } catch {
      showToast("Lỗi khi reset bộ đếm", "error");
    } finally {
      setResetting(false);
    }
  };

  const totalUsedToday = Object.values(usage?.models || {}).reduce(
    (sum, item) => sum + (item?.used || 0),
    0
  );

  const activeModelLimit =
    dailyLimits[selectedModel] ??
    models.find((m) => m.id === selectedModel)?.defaultDailyLimit ??
    250;
  const activeModelUsed = usage?.models?.[selectedModel]?.used || 0;
  const activeModelRemaining = Math.max(0, activeModelLimit - activeModelUsed);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#181a28] via-[#151726] to-[#131520] border border-orange-500/25 rounded-2xl p-5 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="p-2 rounded-xl bg-orange-500/15 text-orange-400">
                <Sparkles className="w-5 h-5" />
              </span>
              <h2 className="text-lg font-bold text-white">
                Cấu Hình Phiên Bản AI Gemini &amp; Lượt Dùng Hôm Nay
              </h2>
              {configured ? (
                <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30">
                  API Key đã kết nối
                </Badge>
              ) : (
                <Badge className="bg-red-500/20 text-red-300 border-red-500/30">
                  Chưa có GEMINI_API_KEY
                </Badge>
              )}
            </div>
            <p className="text-xs sm:text-sm text-gray-400 max-w-2xl leading-relaxed">
              Chọn phiên bản Gemini ưu tiên cho toàn bộ tính năng sinh tiêu đề, mô tả SEO, chiến lược và AI Council. Nếu model đang chọn gặp lỗi <span className="text-amber-300 font-medium">503</span> hoặc <span className="text-red-300 font-medium">429</span>, hệ thống tự chuyển sang model dự phòng.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => loadSettings(true)}
              disabled={refreshingList}
              className="border-white/10 text-gray-200 hover:bg-white/5 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 mr-1.5 ${refreshingList ? "animate-spin" : ""}`} />
              Tải list từ Google
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleResetUsage}
              disabled={resetting}
              className="border-white/10 text-gray-200 hover:bg-white/5 cursor-pointer"
            >
              <RotateCcw className={`w-4 h-4 mr-1.5 ${resetting ? "animate-spin" : ""}`} />
              Reset lượt hôm nay
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={saving || !dirty}
              className="bg-orange-700 hover:bg-orange-600 text-white border-0 cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-1.5" />
              )}
              Lưu cấu hình
            </Button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/10">
          <div className="bg-black/25 border border-white/5 rounded-xl p-3.5">
            <div className="text-xs text-gray-400">Model đang ưu tiên</div>
            <div className="text-sm sm:text-base font-bold text-orange-400 mt-1 truncate">
              {selectedModel}
            </div>
          </div>
          <div className="bg-black/25 border border-white/5 rounded-xl p-3.5">
            <div className="text-xs text-gray-400">Lượt còn lại (Model đang chọn)</div>
            <div className="text-sm sm:text-base font-bold text-emerald-400 mt-1">
              {activeModelRemaining.toLocaleString("vi-VN")} / {activeModelLimit.toLocaleString("vi-VN")} lượt
            </div>
          </div>
          <div className="bg-black/25 border border-white/5 rounded-xl p-3.5">
            <div className="text-xs text-gray-400">
              Tổng lượt Vam3D đã gọi ({usage?.date || "Hôm nay"} PT)
            </div>
            <div className="text-sm sm:text-base font-bold text-white mt-1">
              {totalUsedToday.toLocaleString("vi-VN")} lượt
            </div>
          </div>
        </div>
      </div>

      {/* Technical Note */}
      <div className="flex items-start gap-2.5 bg-blue-500/10 border border-blue-500/20 rounded-xl p-3.5 text-xs text-gray-300">
        <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Google Gemini API không trả về trực tiếp số lượt còn lại từ Google AI Studio, nên hệ thống tự đếm chính xác mọi lượt Vam3D gọi theo ngày (tự reset lúc <strong className="text-white">00:00 giờ Pacific</strong> — khoảng 14:00–15:00 giờ Việt Nam, khớp lịch reset quota của Google). Bạn có thể chỉnh cột <strong className="text-white">Hạn mức/ngày (RPD)</strong> cho khớp gói API của mình rồi bấm <strong className="text-white">Lưu cấu hình</strong>.
        </p>
      </div>

      {/* Model List Table */}
      <div className="bg-[#131520] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">
            Danh sách phiên bản AI ({models.length} model)
          </h3>
          {dirty && (
            <span className="text-xs text-amber-300 font-medium">
              • Có thay đổi chưa lưu
            </span>
          )}
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-gray-400 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-orange-400" />
            Đang tải danh sách model từ Google Gemini...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-gray-400 bg-black/20">
                  <th className="py-3 px-4">Chọn</th>
                  <th className="py-3 px-4">Phiên bản Model</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 min-w-[210px]">Lượt hôm nay / Còn lại</th>
                  <th className="py-3 px-4">Hạn mức/ngày</th>
                  <th className="py-3 px-4 text-right">Kiểm tra</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm">
                {models.map((m) => {
                  const isSelected = selectedModel === m.id;
                  const stat = usage?.models?.[m.id];
                  const used = stat?.used || 0;
                  const limit = dailyLimits[m.id] ?? m.defaultDailyLimit;
                  const remaining = Math.max(0, limit - used);
                  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
                  const barColor =
                    pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-emerald-500";
                  const liveTest = testMessages[m.id];

                  return (
                    <tr
                      key={m.id}
                      className={`transition-colors ${
                        isSelected ? "bg-orange-500/10" : "hover:bg-white/[0.02]"
                      }`}
                    >
                      <td className="py-3.5 px-4 align-top">
                        <button
                          type="button"
                          onClick={() => handleSelectModel(m.id)}
                          aria-label={`Chọn model ${m.id}`}
                          className={`w-6 h-6 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-orange-600 border-orange-500 text-white"
                              : "border-white/25 bg-black/30 hover:border-orange-400"
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </button>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleSelectModel(m.id)}
                            className="font-semibold text-white hover:text-orange-400 transition-colors text-left cursor-pointer"
                          >
                            {m.id}
                          </button>
                          {isSelected && (
                            <Badge className="bg-orange-500/20 text-orange-300 border-orange-500/30 text-[10px]">
                              Đang dùng
                            </Badge>
                          )}
                          {m.isLiveFromGoogle && (
                            <Badge className="bg-cyan-500/15 text-cyan-300 border-cyan-500/30 text-[10px]">
                              Google Live
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-gray-400 mt-1 line-clamp-2 max-w-md">
                          {m.description}
                        </p>
                        {liveTest && (
                          <p
                            className={`text-[11px] mt-1 font-medium ${
                              liveTest.ok ? "text-emerald-400" : "text-red-400"
                            }`}
                          >
                            {liveTest.msg}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        {!stat ? (
                          <span className="text-xs text-gray-400">Chưa gọi hôm nay</span>
                        ) : stat.lastStatus === "ok" ? (
                          <div className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              Hoạt động{stat.lastLatencyMs ? ` (${stat.lastLatencyMs}ms)` : ""}
                            </span>
                          </div>
                        ) : stat.lastStatus === "503" ? (
                          <div className="inline-flex items-center gap-1.5 text-xs text-amber-400 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>503 Quá tải</span>
                          </div>
                        ) : stat.lastStatus === "429" ? (
                          <div className="inline-flex items-center gap-1.5 text-xs text-red-400 font-medium">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>429 Hết lượt</span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 text-xs text-red-400 font-medium">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Lỗi gần nhất</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-gray-300">
                            Đã dùng: <strong className="text-white">{used}</strong>
                          </span>
                          <span
                            className={`font-semibold ${
                              remaining === 0
                                ? "text-red-400"
                                : pct >= 70
                                  ? "text-amber-300"
                                  : "text-emerald-400"
                            }`}
                          >
                            Còn {remaining.toLocaleString("vi-VN")}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${barColor}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <input
                          type="number"
                          min={0}
                          max={1000000}
                          aria-label={`Hạn mức mỗi ngày cho ${m.id}`}
                          value={limit}
                          onChange={(e) => handleLimitChange(m.id, e.target.value)}
                          className="w-24 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-orange-500"
                        />
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={testingModel === m.id || !configured}
                          onClick={() => handleTestModel(m.id)}
                          className="border-white/15 text-gray-200 hover:bg-white/10 cursor-pointer h-8 px-2.5 text-xs"
                        >
                          {testingModel === m.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <>
                              <Zap className="w-3.5 h-3.5 mr-1 text-amber-400" />
                              Test
                            </>
                          )}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
