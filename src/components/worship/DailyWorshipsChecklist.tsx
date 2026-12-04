"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  RotateCcw,
  Lock,
  Sparkles,
  AlertCircle,
  WifiOff,
  RefreshCw,
  Clock,
  Plus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  enqueueSyncMutation,
  flushSyncQueue,
  getSyncQueue,
} from "@/lib/offline/syncQueue";
import type { WorshipCategory } from "@/types/database";

export interface DailyWorshipItem {
  id: string;
  title: string;
  description?: string | null;
  category: WorshipCategory;
  points: number;
  is_private: boolean;
}

export interface CompletionRecord {
  id: string;
  worship_id: string;
  target_date: string;
  status: "completed" | "cancelled";
  pending_sync?: boolean;
}

interface DateOption {
  date: string;
  label: string;
}

interface DailyWorshipsChecklistProps {
  familyId: string;
  worships: DailyWorshipItem[];
  initialCompletions: CompletionRecord[];
  initialPoints: number;
  dateOptions: DateOption[];
}

const CATEGORY_LABELS: Record<WorshipCategory, string> = {
  fard: "فرائض",
  nafilah: "نوافل",
  quran: "قرآن",
  dhikr: "أذكار",
  charity: "صدقة",
  other: "أخرى",
};

export function DailyWorshipsChecklist({
  familyId,
  worships,
  initialCompletions,
  initialPoints,
  dateOptions,
}: DailyWorshipsChecklistProps) {
  const [selectedDate, setSelectedDate] = useState(dateOptions[0].date);
  const [completions, setCompletions] =
    useState<CompletionRecord[]>(initialCompletions);
  const [totalPoints, setTotalPoints] = useState(initialPoints);
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [queuedCount, setQueuedCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const handleSyncNow = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    setSyncing(true);
    const supabase = createClient();
    const { remaining } = await flushSyncQueue(supabase);
    setQueuedCount(remaining);
    if (remaining === 0) {
      setCompletions((prev) =>
        prev.map((c) => ({ ...c, pending_sync: false }))
      );
    }
    setSyncing(false);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => {
      setMounted(true);
      setIsOnline(navigator.onLine);
      const qLen = getSyncQueue().length;
      setQueuedCount(qLen);
      if (navigator.onLine && qLen > 0) {
        void handleSyncNow();
      }
    });

    const onOnline = () => {
      setIsOnline(true);
      void handleSyncNow();
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [handleSyncNow]);

  async function handleComplete(worship: DailyWorshipItem) {
    setError(null);
    setPendingIds((prev) => ({ ...prev, [worship.id]: true }));

    const idempotencyKey = crypto.randomUUID();
    const tempId = `temp-${worship.id}-${selectedDate}`;
    const offline = typeof navigator !== "undefined" && !navigator.onLine;

    setCompletions((prev) => [
      ...prev.filter(
        (c) => !(c.worship_id === worship.id && c.target_date === selectedDate)
      ),
      {
        id: tempId,
        worship_id: worship.id,
        target_date: selectedDate,
        status: "completed",
        pending_sync: offline,
      },
    ]);
    setTotalPoints((p) => p + worship.points);

    if (offline) {
      enqueueSyncMutation({
        id: idempotencyKey,
        type: "record",
        familyId,
        worshipId: worship.id,
        targetDate: selectedDate,
        idempotencyKey,
      });
      setQueuedCount(getSyncQueue().length);
      setPendingIds((prev) => ({ ...prev, [worship.id]: false }));
      return;
    }

    const supabase = createClient();
    const { data: completionId, error: rpcError } = await supabase.rpc(
      "record_worship_completion",
      {
        p_family_id: familyId,
        p_worship_id: worship.id,
        p_log_date: selectedDate,
        p_idempotency_key: idempotencyKey,
      }
    );

    if (rpcError || !completionId) {
      // Fallback to offline queue if network failed
      enqueueSyncMutation({
        id: idempotencyKey,
        type: "record",
        familyId,
        worshipId: worship.id,
        targetDate: selectedDate,
        idempotencyKey,
      });
      setQueuedCount(getSyncQueue().length);
      setCompletions((prev) =>
        prev.map((c) => (c.id === tempId ? { ...c, pending_sync: true } : c))
      );
      setError("تم الحفظ محلياً وسيتم المزامنة تلقائياً عند استقرار الاتصال.");
    } else {
      setCompletions((prev) =>
        prev.map((c) =>
          c.id === tempId ? { ...c, id: completionId, pending_sync: false } : c
        )
      );
    }

    setPendingIds((prev) => ({ ...prev, [worship.id]: false }));
  }

  async function handleUndo(
    worship: DailyWorshipItem,
    completion: CompletionRecord
  ) {
    if (completion.id.startsWith("temp-")) return;
    setError(null);
    setPendingIds((prev) => ({ ...prev, [worship.id]: true }));

    const prevCompletions = completions;
    const prevPoints = totalPoints;

    setCompletions((prev) =>
      prev.map((c) =>
        c.id === completion.id ? { ...c, status: "cancelled" } : c
      )
    );
    setTotalPoints((p) => Math.max(0, p - worship.points));

    const supabase = createClient();
    const { error: rpcError } = await supabase.rpc(
      "cancel_worship_completion",
      {
        p_completion_id: completion.id,
      }
    );

    if (rpcError) {
      setCompletions(prevCompletions);
      setTotalPoints(prevPoints);
      setError(rpcError.message || "تعذر التراجع عن الإنجاز.");
    }

    setPendingIds((prev) => ({ ...prev, [worship.id]: false }));
  }

  const completedTodayCount = worships.filter((w) =>
    completions.some(
      (c) =>
        c.worship_id === w.id &&
        c.target_date === selectedDate &&
        c.status === "completed"
    )
  ).length;
  const progressPercent =
    worships.length > 0
      ? Math.round((completedTodayCount / worships.length) * 100)
      : 0;

  return (
    <section className="mb-6 rounded-3xl border border-border bg-surface p-6 shadow-sm transition-shadow">
      {/* Offline / Pending Sync Banner */}
      {mounted && (!isOnline || queuedCount > 0) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-2.5 text-xs text-foreground">
          <div className="flex items-center gap-2">
            <WifiOff className="h-4 w-4 text-warning" />
            <span>
              {!isOnline
                ? "أنت تعمل دون اتصال — يتم حفظ إنجازاتك محلياً"
                : `يوجد ${queuedCount} عملية بانتظار المزامنة`}
            </span>
          </div>
          {isOnline && queuedCount > 0 && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSyncNow()}
              className="inline-flex items-center gap-1 rounded-xl bg-surface px-3 py-1 font-semibold text-primary shadow-2xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
              />
              مزامنة الآن
            </button>
          )}
        </div>
      )}

      {/* Header & Points */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-primary">عباداتي اليوم</h2>
          <p className="text-xs text-muted">
            يمكنك تسجيل أو تعديل إنجازات اليوم وآخر 48 ساعة
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-2xl bg-primary/10 px-4 py-2 text-sm font-bold text-primary">
          <Sparkles className="h-4 w-4 text-warning" />
          <span>{totalPoints} نقطة</span>
        </div>
      </div>

      {/* Daily Progress Bar */}
      {worships.length > 0 && (
        <div className="mb-5 rounded-2xl border border-border/70 bg-background/60 p-3.5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-muted">
              إنجاز اليوم ({completedTodayCount} من {worships.length})
            </span>
            <span className="font-bold text-primary">{progressPercent}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-border/60">
            <div
              className="h-full rounded-full bg-success transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* 48h Date Switcher */}
      <div className="mb-5 flex gap-2">
        {dateOptions.map((opt) => {
          const active = opt.date === selectedDate;
          return (
            <button
              key={opt.date}
              type="button"
              onClick={() => setSelectedDate(opt.date)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-primary text-white"
                  : "border border-border bg-background text-muted hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-warning/15 p-3 text-xs font-medium text-foreground">
          <AlertCircle className="h-4 w-4 shrink-0 text-warning" />
          <span>{error}</span>
        </div>
      )}

      {worships.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-background/50 p-6 text-center">
          <p className="text-sm font-medium text-foreground">
            لا توجد عبادات مضافة لهذه العائلة بعد
          </p>
          <p className="mt-1 text-xs text-muted">
            ابدأ بإضافة العبادات اليومية ليتمكن أفراد العائلة من تسجيل إنجازاتهم.
          </p>
          <Link
            href={`/dashboard/worships?family=${familyId}`}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            أضف أول عبادة للعائلة
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {worships.map((worship) => {
            const completion = completions.find(
              (c) =>
                c.worship_id === worship.id &&
                c.target_date === selectedDate &&
                c.status === "completed"
            );
            const isCompleted = Boolean(completion);
            const isPendingSync = Boolean(completion?.pending_sync);
            const isBusy = Boolean(pendingIds[worship.id]);

            return (
              <div
                key={worship.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 transition-colors ${
                  isPendingSync
                    ? "border-warning/40 bg-warning/5"
                    : isCompleted
                      ? "border-success/30 bg-success/5"
                      : "border-border bg-background/50"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {worship.title}
                    </span>
                    {worship.is_private && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-secondary/10 px-2 py-0.5 text-[11px] font-medium text-secondary">
                        <Lock className="h-3 w-3" />
                        خاصة بك فقط
                      </span>
                    )}
                    {isPendingSync && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-medium text-warning">
                        <Clock className="h-3 w-3" />
                        قيد المزامنة — محفوظ محلياً
                      </span>
                    )}
                  </div>
                  {worship.description && (
                    <p className="text-xs text-secondary/90">
                      {worship.description}
                    </p>
                  )}
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <span>{CATEGORY_LABELS[worship.category]}</span>
                    <span>•</span>
                    <span className="font-medium text-primary">
                      {worship.points} نقطة
                    </span>
                  </div>
                </div>

                {isCompleted && completion ? (
                  <button
                    type="button"
                    disabled={isBusy || isPendingSync}
                    onClick={() => handleUndo(worship, completion)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-muted transition-colors hover:text-foreground disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    تراجع
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleComplete(worship)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-success px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    تم الإنجاز
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
