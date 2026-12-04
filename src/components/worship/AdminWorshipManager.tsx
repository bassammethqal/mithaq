"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Archive, RotateCcw, Lock, Users, AlertCircle, Pencil, Check, X, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { WorshipCategory, WorshipFrequency } from "@/types/database";

export interface AdminWorshipItem {
  id: string;
  title: string;
  category: WorshipCategory;
  points: number;
  is_private: boolean;
  is_active: boolean;
  frequency: WorshipFrequency;
}

interface MemberOption {
  user_id: string;
  full_name: string;
}

interface AdminWorshipManagerProps {
  familyId: string;
  userId: string;
  initialWorships: AdminWorshipItem[];
  members: MemberOption[];
}

const CATEGORY_LABELS: Record<WorshipCategory, string> = {
  fard: "فرائض",
  nafilah: "نوافل",
  quran: "قرآن",
  dhikr: "أذكار",
  charity: "صدقة",
  other: "أخرى",
};

const FREQUENCY_LABELS: Record<WorshipFrequency, string> = {
  daily: "يومية",
  weekly: "أسبوعية",
  custom: "مخصصة",
};

const DAYS_OF_WEEK = [
  { value: 0, label: "الأحد" },
  { value: 1, label: "الإثنين" },
  { value: 2, label: "الثلاثاء" },
  { value: 3, label: "الأربعاء" },
  { value: 4, label: "الخميس" },
  { value: 5, label: "الجمعة" },
  { value: 6, label: "السبت" },
];

export function AdminWorshipManager({
  familyId,
  userId,
  initialWorships,
  members,
}: AdminWorshipManagerProps) {
  const router = useRouter();
  const [worships, setWorships] = useState<AdminWorshipItem[]>(initialWorships);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<WorshipCategory>("fard");
  const [frequency, setFrequency] = useState<WorshipFrequency>("daily");
  const [selectedDays, setSelectedDays] = useState<number[]>([5]); // Friday default
  const [points, setPoints] = useState(10);
  const [isPrivate, setIsPrivate] = useState(false);
  const [assignAll, setAssignAll] = useState(true);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState<WorshipCategory>("fard");
  const [editPoints, setEditPoints] = useState(10);
  const [editSaving, setEditSaving] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  function toggleDay(day: number) {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  function toggleMember(memberId: string) {
    setSelectedMembers((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  }

  async function handleCreateWorship(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("يرجى إدخال اسم العبادة.");
      return;
    }

    const isDuplicate = worships.some(
      (w) => w.title.trim().toLowerCase() === trimmedTitle.toLowerCase()
    );
    if (isDuplicate) {
      setError("توجد عبادة بنفس هذا الاسم مسبقاً في العائلة.");
      return;
    }

    if (points < 1 || points > 50) {
      setError("النقاط يجب أن تكون بين 1 و 50 نقطة.");
      return;
    }

    setLoading(true);
    const supabase = createClient();

    const { data: newWorship, error: worshipError } = await supabase
      .from("worships")
      .insert({
        family_id: familyId,
        title: title.trim(),
        category,
        type: "boolean",
        target_value: 1,
        points,
        is_private: isPrivate,
        created_by: userId,
      })
      .select("id, title, category, points, is_private, is_active")
      .single();

    if (worshipError || !newWorship) {
      setError(worshipError?.message || "تعذر إضافة العبادة.");
      setLoading(false);
      return;
    }

    await supabase.from("worship_schedules").insert({
      worship_id: newWorship.id,
      frequency,
      days_of_week: frequency === "weekly" ? selectedDays : null,
    });

    if (!isPrivate && !assignAll && selectedMembers.length > 0) {
      await supabase.from("worship_assignments").insert(
        selectedMembers.map((uid) => ({
          worship_id: newWorship.id,
          user_id: uid,
          is_active: true,
        }))
      );
    }

    setWorships((prev) => [
      { ...newWorship, frequency },
      ...prev,
    ]);
    setTitle("");
    setPoints(10);
    setIsPrivate(false);
    setAssignAll(true);
    setSelectedMembers([]);
    setLoading(false);
    router.refresh();
  }

  async function handleToggleActive(item: AdminWorshipItem) {
    const supabase = createClient();
    const nextActive = !item.is_active;

    const { error: updateError } = await supabase
      .from("worships")
      .update({
        is_active: nextActive,
        archived_at: nextActive ? null : new Date().toISOString(),
      })
      .eq("id", item.id);

    if (!updateError) {
      setWorships((prev) =>
        prev.map((w) =>
          w.id === item.id ? { ...w, is_active: nextActive } : w
        )
      );
      router.refresh();
    }
  }

  function startEdit(item: AdminWorshipItem) {
    setError(null);
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditCategory(item.category);
    setEditPoints(item.points);
  }

  async function handleSaveEdit(id: string) {
    setError(null);
    const trimmed = editTitle.trim();
    if (!trimmed) {
      setError("يرجى إدخال اسم العبادة.");
      return;
    }

    const isDuplicate = worships.some(
      (w) =>
        w.id !== id && w.title.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (isDuplicate) {
      setError("توجد عبادة أخرى بنفس هذا الاسم في العائلة.");
      return;
    }

    if (editPoints < 1 || editPoints > 50) {
      setError("النقاط يجب أن تكون بين 1 و 50 نقطة.");
      return;
    }

    setEditSaving(true);
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("worships")
      .update({
        title: trimmed,
        category: editCategory,
        points: editPoints,
      })
      .eq("id", id);

    if (updateError) {
      setError(updateError.message || "تعذر تعديل العبادة.");
      setEditSaving(false);
      return;
    }

    setWorships((prev) =>
      prev.map((w) =>
        w.id === id
          ? { ...w, title: trimmed, category: editCategory, points: editPoints }
          : w
      )
    );
    setEditingId(null);
    setEditSaving(false);
    router.refresh();
  }

  async function handleSoftDelete(item: AdminWorshipItem) {
    if (
      !window.confirm(
        `هل أنت متأكد من حذف "${item.title}"؟ لن تتأثر النقاط والسجلات التاريخية السابقة.`
      )
    ) {
      return;
    }
    const supabase = createClient();
    const { error: delError } = await supabase
      .from("worships")
      .update({
        is_active: false,
        archived_at: new Date().toISOString(),
      })
      .eq("id", item.id);

    if (!delError) {
      setWorships((prev) =>
        prev.map((w) => (w.id === item.id ? { ...w, is_active: false } : w))
      );
      router.refresh();
    }
  }

  return (
    <div className="space-y-8">
      {/* Add Worship Form */}
      <section className="rounded-3xl border border-border bg-surface p-6 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-primary">
          إضافة عبادة جديدة
        </h2>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl bg-warning/15 p-3 text-xs font-medium text-foreground">
            <AlertCircle className="h-4 w-4 shrink-0 text-warning" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleCreateWorship} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">
                اسم العبادة
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: صلاة الفجر في وقتها"
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">
                التصنيف
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as WorshipCategory)}
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
              >
                {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">
                التكرار
              </label>
              <select
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as WorshipFrequency)
                }
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
              >
                <option value="daily">يومية</option>
                <option value="weekly">أسبوعية</option>
                <option value="custom">مخصصة</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">
                النقاط المستحقة (1 - 50)
              </label>
              <input
                type="number"
                min={1}
                max={50}
                required
                value={points}
                onChange={(e) => setPoints(Number(e.target.value))}
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          {frequency === "weekly" && (
            <div>
              <label className="mb-2 block text-xs font-medium text-foreground">
                أيام الأسبوع المستهدفة
              </label>
              <div className="flex flex-wrap gap-2">
                {DAYS_OF_WEEK.map((day) => {
                  const active = selectedDays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleDay(day.value)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "bg-primary text-white"
                          : "border border-border bg-background text-muted"
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Privacy & Assignments */}
          <div className="space-y-3 rounded-2xl border border-border bg-background/60 p-4">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="h-4 w-4 rounded accent-primary"
              />
              <Lock className="h-3.5 w-3.5 text-secondary" />
              عبادة خاصة (لا يراها غيرك في العائلة)
            </label>

            {!isPrivate && (
              <div className="space-y-2 pt-1">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={assignAll}
                    onChange={(e) => setAssignAll(e.target.checked)}
                    className="h-4 w-4 rounded accent-primary"
                  />
                  <Users className="h-3.5 w-3.5 text-secondary" />
                  مخصصة لجميع أفراد العائلة
                </label>

                {!assignAll && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {members.map((m) => {
                      const checked = selectedMembers.includes(m.user_id);
                      return (
                        <button
                          key={m.user_id}
                          type="button"
                          onClick={() => toggleMember(m.user_id)}
                          className={`rounded-xl px-3 py-1.5 text-xs font-medium ${
                            checked
                              ? "bg-secondary text-white"
                              : "border border-border bg-surface text-muted"
                          }`}
                        >
                          {m.full_name || "عضو"}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {loading ? "جاري الإضافة..." : "إضافة العبادة"}
          </button>
        </form>
      </section>

      {/* Worships List */}
      <section className="rounded-3xl border border-border bg-surface p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-primary">
            قائمة عبادات العائلة ({worships.filter((w) => w.is_active).length})
          </h2>
          <button
            type="button"
            onClick={() => setShowArchived((s) => !s)}
            className="text-xs font-medium text-muted hover:text-primary"
          >
            {showArchived ? "إخفاء المؤرشفة" : "عرض المؤرشفة"}
          </button>
        </div>

        {worships.filter((w) => (showArchived ? true : w.is_active)).length ===
        0 ? (
          <p className="text-sm text-muted">
            لا توجد عبادات نشطة حالياً. أضف عبادة جديدة من النموذج أعلاه.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {worships
              .filter((w) => (showArchived ? true : w.is_active))
              .map((item) => {
              const isEditing = editingId === item.id;

              if (isEditing) {
                return (
                  <div key={item.id} className="space-y-3 py-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                      />
                      <select
                        value={editCategory}
                        onChange={(e) =>
                          setEditCategory(e.target.value as WorshipCategory)
                        }
                        className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                      >
                        {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={editPoints}
                        onChange={(e) => setEditPoints(Number(e.target.value))}
                        className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={editSaving}
                        onClick={() => void handleSaveEdit(item.id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {editSaving ? "جاري الحفظ..." : "حفظ"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-muted hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" />
                        إلغاء
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          item.is_active
                            ? "text-foreground"
                            : "text-muted line-through"
                        }`}
                      >
                        {item.title}
                      </span>
                      {item.is_private && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-secondary/10 px-2 py-0.5 text-[11px] font-medium text-secondary">
                          <Lock className="h-3 w-3" />
                          خاصة
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted">
                      <span>{CATEGORY_LABELS[item.category]}</span>
                      <span>•</span>
                      <span>{FREQUENCY_LABELS[item.frequency]}</span>
                      <span>•</span>
                      <span>{item.points} نقطة</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(item)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                        item.is_active
                          ? "border-border bg-background text-muted hover:text-foreground"
                          : "border-success/30 bg-success/10 text-success"
                      }`}
                    >
                      {item.is_active ? (
                        <>
                          <Archive className="h-3.5 w-3.5" />
                          أرشفة
                        </>
                      ) : (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" />
                          إعادة تفعيل
                        </>
                      )}
                    </button>
                    {item.is_active && (
                      <button
                        type="button"
                        onClick={() => void handleSoftDelete(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-warning hover:text-warning"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        حذف
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
