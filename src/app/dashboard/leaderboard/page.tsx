import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowRight, Trophy, Flame, Sparkles, HeartHandshake } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

interface LeaderboardPageProps {
  searchParams: Promise<{ family?: string; period?: string }>;
}

const PERIODS = [
  { key: "weekly", label: "هذا الأسبوع" },
  { key: "monthly", label: "هذا الشهر" },
  { key: "all_time", label: "الإجمالي" },
] as const;

export default function LeaderboardPage(props: LeaderboardPageProps) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-muted">جاري التحميل...</div>
      }
    >
      <LeaderboardContent {...props} />
    </Suspense>
  );
}

async function LeaderboardContent({
  searchParams,
}: LeaderboardPageProps) {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { family: requestedFamilyId, period: requestedPeriod } =
    await searchParams;
  const period =
    requestedPeriod === "monthly" || requestedPeriod === "all_time"
      ? requestedPeriod
      : "weekly";

  const { data: memberships } = await supabase
    .from("family_members")
    .select("family_id, families(id, name)")
    .eq("user_id", user.id)
    .eq("is_active", true);

  if (!memberships || memberships.length === 0) {
    redirect("/dashboard");
  }

  const active =
    memberships.find((m) => m.family_id === requestedFamilyId) ?? memberships[0];
  const fam = Array.isArray(active.families)
    ? active.families[0]
    : active.families;

  const { data: rows } = await supabase.rpc("get_family_leaderboard", {
    p_family_id: active.family_id,
    p_period: period,
  });

  const leaderboard = rows ?? [];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8">
      <div className="mb-6">
        <Link
          href={`/dashboard?family=${active.family_id}`}
          className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-primary"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          العودة للوحة التحكم
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-primary">
            لوحة المنافسة — {fam?.name ?? "العائلة"}
          </h1>
          <Trophy className="h-6 w-6 text-warning" />
        </div>
      </div>

      {/* Gentle Reminder */}
      <div className="mb-6 flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-xs text-muted shadow-2xs">
        <HeartHandshake className="h-5 w-5 shrink-0 text-secondary" />
        <p>
          النقاط والترتيب وسيلة تشجيع وبثّ لروح التنافس الإيجابي بين أفراد
          العائلة فقط، وليست مقياساً للإيمان أو القبول عند الله.
        </p>
      </div>

      {/* Period Switcher */}
      <div className="mb-6 flex gap-2">
        {PERIODS.map((p) => {
          const isActive = p.key === period;
          return (
            <Link
              key={p.key}
              href={`/dashboard/leaderboard?family=${active.family_id}&period=${p.key}`}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                isActive
                  ? "bg-primary text-white"
                  : "border border-border bg-surface text-muted hover:text-foreground"
              }`}
            >
              {p.label}
            </Link>
          );
        })}
      </div>

      {/* Leaderboard List */}
      <section className="rounded-3xl border border-border bg-surface p-6 shadow-xs">
        {leaderboard.length === 0 ? (
          <p className="text-center text-sm text-muted">
            لا توجد بيانات منافسة لهذه الفترة بعد.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {leaderboard.map((row, idx) => {
              const isMe = row.user_id === user.id;
              return (
                <div
                  key={row.user_id}
                  className={`flex flex-wrap items-center justify-between gap-3 py-4 ${
                    isMe ? "rounded-2xl bg-primary/5 px-3" : ""
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl text-xs font-bold ${
                        idx === 0
                          ? "bg-warning/20 text-warning"
                          : "bg-background text-muted"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {row.full_name} {isMe && "(أنت)"}
                      </p>
                      <p className="text-xs text-muted">
                        نسبة الالتزام: {row.commitment_rate}%
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-secondary">
                      <Flame className="h-3.5 w-3.5 text-warning" />
                      {row.current_streak} يوم
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-xl bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                      <Sparkles className="h-3.5 w-3.5 text-warning" />
                      {row.total_points} نقطة
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
