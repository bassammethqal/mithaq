"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Save, ShieldCheck, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ProfilePage() {
  const [fullName, setFullName] = useState("");
  const [hideFromLeaderboard, setHideFromLeaderboard] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from("profiles")
        .select("full_name, hide_from_leaderboard")
        .eq("id", user.id)
        .maybeSingle();

      if (data) {
        setFullName(data.full_name ?? "");
        setHideFromLeaderboard(Boolean(data.hide_from_leaderboard));
      }
      setLoading(false);
    }
    load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        hide_from_leaderboard: hideFromLeaderboard,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-5 py-12">
      <div className="mb-4">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-primary"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          العودة للوحة التحكم
        </Link>
      </div>

      <div className="rounded-3xl border border-border bg-surface p-7 shadow-xs">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-primary">
              الملف الشخصي والخصوصية
            </h1>
            <p className="text-xs text-muted">
              تحكم في اسمك الظاهر وخصوصية ترتيبك في العائلة
            </p>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-muted">جاري التحميل...</p>
        ) : (
          <form onSubmit={handleSave} className="space-y-5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground">
                الاسم الكامل
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-background/60 p-4">
              <input
                type="checkbox"
                checked={hideFromLeaderboard}
                onChange={(e) => setHideFromLeaderboard(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-primary"
              />
              <div>
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <ShieldCheck className="h-4 w-4 text-secondary" />
                  إخفاء ترتيبي من لوحة المنافسة العلنية
                </span>
                <p className="mt-1 text-[11px] text-muted">
                  عند التفعيل، لن يظهر اسمك أو ترتيبك لبقية أعضاء العائلة في
                  لوحة الصدارة، بينما تبقى نقاطك محفوظة لك.
                </p>
              </div>
            </label>

            {saved && (
              <p className="text-xs font-medium text-success">
                تم حفظ الإعدادات بنجاح.
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "جاري الحفظ..." : "حفظ التغييرات"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
