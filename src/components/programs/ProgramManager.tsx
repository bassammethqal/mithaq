"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Plus, AlertCircle, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export interface ProgramItem {
  id: string;
  title: string;
  description: string | null;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

interface OptionItem {
  id: string;
  label: string;
}

interface ProgramManagerProps {
  familyId: string;
  isAdmin: boolean;
  initialPrograms: ProgramItem[];
  worships: OptionItem[];
  members: OptionItem[];
  todayDate: string;
}

function getProgramStatus(p: ProgramItem, today: string) {
  if (!p.is_active) return { label: "متوقف", cls: "bg-background text-muted" };
  if (today < p.start_date)
    return { label: "قادم", cls: "bg-warning/15 text-warning" };
  if (today > p.end_date)
    return { label: "مكتمل", cls: "bg-secondary/15 text-secondary" };
  return { label: "نشط", cls: "bg-success/10 text-success" };
}

export function ProgramManager({
  familyId,
  isAdmin,
  initialPrograms,
  worships,
  members,
  todayDate,
}: ProgramManagerProps) {
  const router = useRouter();
  const [programs, setPrograms] = useState<ProgramItem[]>(initialPrograms);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState(todayDate);
  const [endDate, setEndDate] = useState(todayDate);
  const [selectedWorships, setSelectedWorships] = useState<string[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<string[]>(
    members.map((m) => m.id)
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function toggleItem(list: string[], setList: (v: string[]) => void, id: string) {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { data: programId, error: rpcError } = await supabase.rpc(
      "create_faith_program",
      {
        p_family_id: familyId,
        p_title: title.trim(),
        p_description: description.trim() || null,
        p_start_date: startDate,
        p_end_date: endDate,
        p_worship_ids: selectedWorships,
        p_member_ids: selectedMembers,
      }
    );

    if (rpcError || !programId) {
      setError(rpcError?.message || "تعذر إنشاء البرنامج الإيماني.");
      setLoading(false);
      return;
    }

    setPrograms((prev) => [
      {
        id: programId,
        title: title.trim(),
        description: description.trim() || null,
        start_date: startDate,
        end_date: endDate,
        is_active: true,
      },
      ...prev,
    ]);
    setTitle("");
    setDescription("");
    setSelectedWorships([]);
    setLoading(false);
    router.refresh();
  }

  return (
    <div className="space-y-8">
      {isAdmin && (
        <section className="rounded-3xl border border-border bg-surface p-6 shadow-xs">
          <h2 className="mb-4 text-base font-bold text-primary">
            إنشاء برنامج إيماني جديد
          </h2>

          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl bg-warning/15 p-3 text-xs font-medium text-foreground">
              <AlertCircle className="h-4 w-4 shrink-0 text-warning" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">
                اسم البرنامج
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: برنامج العشر من ذي الحجة"
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">
                الوصف (اختياري)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="هدف البرنامج وتفاصيله"
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  تاريخ البداية
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground">
                  تاريخ النهاية
                </label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
            </div>

            {worships.length > 0 && (
              <div>
                <label className="mb-2 block text-xs font-medium text-foreground">
                  العبادات المرتبطة بالبرنامج
                </label>
                <div className="flex flex-wrap gap-2">
                  {worships.map((w) => {
                    const active = selectedWorships.includes(w.id);
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() =>
                          toggleItem(selectedWorships, setSelectedWorships, w.id)
                        }
                        className={`rounded-xl px-3 py-1.5 text-xs font-medium ${
                          active
                            ? "bg-primary text-white"
                            : "border border-border bg-background text-muted"
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {members.length > 0 && (
              <div>
                <label className="mb-2 block text-xs font-medium text-foreground">
                  الأعضاء المشاركون
                </label>
                <div className="flex flex-wrap gap-2">
                  {members.map((m) => {
                    const active = selectedMembers.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          toggleItem(selectedMembers, setSelectedMembers, m.id)
                        }
                        className={`rounded-xl px-3 py-1.5 text-xs font-medium ${
                          active
                            ? "bg-secondary text-white"
                            : "border border-border bg-background text-muted"
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {loading ? "جاري الإنشاء..." : "إنشاء البرنامج"}
            </button>
          </form>
        </section>
      )}

      {/* Programs List */}
      <section className="rounded-3xl border border-border bg-surface p-6 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-primary">
          البرامج الإيمانية ({programs.length})
        </h2>

        {programs.length === 0 ? (
          <p className="text-sm text-muted">لا توجد برامج إيمانية حالياً.</p>
        ) : (
          <div className="space-y-3">
            {programs.map((prog) => {
              const st = getProgramStatus(prog, todayDate);
              return (
                <div
                  key={prog.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background/50 p-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                      <h3 className="text-sm font-semibold text-foreground">
                        {prog.title}
                      </h3>
                    </div>
                    {prog.description && (
                      <p className="text-xs text-muted">{prog.description}</p>
                    )}
                    <p className="inline-flex items-center gap-1 text-[11px] text-muted">
                      <Calendar className="h-3 w-3" />
                      {prog.start_date} ← {prog.end_date}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${st.cls}`}
                  >
                    {st.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
