"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { KeyRound, ArrowRight, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function JoinFamilyPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlCode = params.get("code");
    if (urlCode) {
      void Promise.resolve().then(() => setCode(urlCode.toUpperCase()));
    }
  }, []);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { data: familyId, error: rpcError } = await supabase.rpc(
      "join_family_by_invite",
      { p_code: code.trim().toUpperCase() }
    );

    if (rpcError) {
      setError(rpcError.message || "تعذر الانضمام برمز الدعوة.");
      setLoading(false);
      return;
    }

    router.push(familyId ? `/dashboard?family=${familyId}` : "/dashboard");
    router.refresh();
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-12">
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
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary/15 text-secondary">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-primary">الانضمام لعائلة</h1>
            <p className="text-xs text-muted">
              أدخل رمز الدعوة الذي شاركه معك مسؤول العائلة
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl bg-warning/15 p-3 text-xs font-medium text-foreground">
            <AlertCircle className="h-4 w-4 shrink-0 text-warning" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-foreground">
              رمز الدعوة
            </label>
            <input
              type="text"
              required
              dir="ltr"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABCD1234"
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-center font-mono text-base font-semibold tracking-widest text-foreground uppercase outline-none focus:border-primary"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-primary py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {loading ? "جاري الانضمام..." : "انضمام للعائلة"}
          </button>
        </form>
      </div>
    </main>
  );
}
