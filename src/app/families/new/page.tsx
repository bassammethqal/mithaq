"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Users, ArrowRight, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function NewFamilyPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [timezone, setTimezone] = useState("Asia/Riyadh");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { data, error: rpcError } = await supabase.rpc(
      "create_family_with_setup",
      {
        p_name: name,
        p_description: description || null,
        p_timezone: timezone,
      }
    );

    if (rpcError) {
      setError(rpcError.message || "تعذر إنشاء العائلة.");
      setLoading(false);
      return;
    }

    const familyId =
      typeof data === "object" && data !== null && "family_id" in data
        ? (data as { family_id: string }).family_id
        : "";

    if (!familyId) {
      setError("تعذر الحصول على معرف العائلة الجديدة من الخادم.");
      setLoading(false);
      return;
    }

    window.location.href = `/dashboard?family=${familyId}`;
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
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-primary">إنشاء عائلة جديدة</h1>
            <p className="text-xs text-muted">
              ستصبح مسؤول العائلة تلقائياً مع توليد رمز دعوة للأعضاء
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl bg-warning/15 p-3 text-xs font-medium text-foreground">
            <AlertCircle className="h-4 w-4 shrink-0 text-warning" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-foreground">
              اسم العائلة
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: عائلة آل محمد"
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-foreground">
              وصف مختصر (اختياري)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثال: نتنافس في الطاعات ونشجع بعضنا يومياً"
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-foreground">
              التوقيت المحلي للعائلة
            </label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
            >
              <option value="Asia/Riyadh">الرياض (Asia/Riyadh)</option>
              <option value="Asia/Dubai">دبي (Asia/Dubai)</option>
              <option value="Asia/Kuwait">الكويت (Asia/Kuwait)</option>
              <option value="Africa/Cairo">القاهرة (Africa/Cairo)</option>
              <option value="Asia/Amman">عمّان (Asia/Amman)</option>
              <option value="UTC">التوقيت العالمي (UTC)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-primary py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {loading ? "جاري الإنشاء..." : "إنشاء العائلة"}
          </button>
        </form>
      </div>
    </main>
  );
}
