import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Users, Plus, KeyRound, Shield, User, Settings2, Trophy, Calendar } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  CopyInviteButton,
  FamilySwitcher,
  SignOutButton,
} from "@/components/family/DashboardControls";
import { DailyWorshipsChecklist } from "@/components/worship/DailyWorshipsChecklist";
import { NotificationBell } from "@/components/notifications/NotificationBell";

interface DashboardPageProps {
  searchParams: Promise<{ family?: string }>;
}

async function DashboardContent({
  searchParams,
}: DashboardPageProps) {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { family: requestedFamilyId } = await searchParams;

  // Fetch all active families for this user
  const { data: memberships, error: membershipsError } = await supabase
    .from("family_members")
    .select("family_id, role, families(id, name, description)")
    .eq("user_id", user.id)
    .eq("is_active", true);

  const userFamilies = (memberships ?? [])
    .map((m) => {
      const fam = Array.isArray(m.families) ? m.families[0] : m.families;
      return fam
        ? {
            id: fam.id,
            name: fam.name,
            description: fam.description,
            role: m.role,
          }
        : null;
    })
    .filter((f): f is NonNullable<typeof f> => f !== null);

  if (userFamilies.length === 0) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-12">
        <div className="mb-4 flex justify-end">
          <SignOutButton />
        </div>
        <div className="rounded-3xl border border-border bg-surface p-8 text-center shadow-xs">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Users className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold text-primary">مرحباً بك في ميثاق</h1>
          {membershipsError && (
            <div className="mt-3 rounded-xl bg-warning/15 p-3 text-xs font-medium text-foreground">
              خطأ في جلب العائلات: {membershipsError.message}
            </div>
          )}
          <p className="mt-2 text-sm text-muted">
            لم تنضم إلى أي عائلة بعد. يمكنك إنشاء عائلتك الخاصة أو الانضمام عبر
            رمز دعوة.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/families/new"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              إنشاء عائلة جديدة
            </Link>
            <Link
              href="/families/join"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground"
            >
              <KeyRound className="h-4 w-4" />
              الانضمام برمز دعوة
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const activeFamily =
    userFamilies.find((f) => f.id === requestedFamilyId) ?? userFamilies[0];

  // Fetch active invite code for active family
  const { data: invite } = await supabase
    .from("family_invites")
    .select("code")
    .eq("family_id", activeFamily.id)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // Fetch members of active family
  const { data: members } = await supabase
    .from("family_members")
    .select("id, user_id, role, profiles(full_name)")
    .eq("family_id", activeFamily.id)
    .eq("is_active", true);

  // Fetch family timezone
  const { data: settings } = await supabase
    .from("family_settings")
    .select("timezone")
    .eq("family_id", activeFamily.id)
    .maybeSingle();

  const tz = settings?.timezone ?? "Asia/Riyadh";
  const formatDateInTz = (offsetDays: number) => {
    const d = new Date();
    d.setDate(d.getDate() - offsetDays);
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  };

  const dateOptions = [
    { date: formatDateInTz(0), label: "اليوم" },
    { date: formatDateInTz(1), label: "أمس" },
    { date: formatDateInTz(2), label: "قبل أمس" },
  ];

  // Fetch active worships for family
  const { data: worshipsData } = await supabase
    .from("worships")
    .select("id, title, description, category, points, is_private")
    .eq("family_id", activeFamily.id)
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  // Fetch user completions in the 48h window
  const { data: completionsData } = await supabase
    .from("worship_completions")
    .select("id, worship_id, target_date, status")
    .eq("family_id", activeFamily.id)
    .eq("user_id", user.id)
    .gte("target_date", dateOptions[2].date)
    .lte("target_date", dateOptions[0].date);

  // Fetch user's total points in this family
  const { data: ledgerData } = await supabase
    .from("points_ledger")
    .select("points_delta")
    .eq("family_id", activeFamily.id)
    .eq("user_id", user.id);

  const initialPoints = (ledgerData ?? []).reduce(
    (sum, row) => sum + row.points_delta,
    0
  );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8">
      {/* Top Bar */}
      <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-primary">
            {activeFamily.name}
          </h1>
          <FamilySwitcher
            families={userFamilies.map((f) => ({ id: f.id, name: f.name }))}
            activeFamilyId={activeFamily.id}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <NotificationBell />
          <Link
            href={`/dashboard/leaderboard?family=${activeFamily.id}`}
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary"
          >
            <Trophy className="h-3.5 w-3.5 text-warning" />
            المنافسة
          </Link>
          <Link
            href={`/dashboard/programs?family=${activeFamily.id}`}
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary"
          >
            <Calendar className="h-3.5 w-3.5 text-secondary" />
            البرامج
          </Link>
          <Link
            href="/dashboard/profile"
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary"
          >
            <User className="h-3.5 w-3.5" />
            حسابي
          </Link>
          {activeFamily.role === "admin" && (
            <Link
              href={`/dashboard/worships?family=${activeFamily.id}`}
              className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
            >
              <Settings2 className="h-3.5 w-3.5" />
              إدارة العبادات
            </Link>
          )}
          <Link
            href="/families/new"
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            عائلة جديدة
          </Link>
          <Link
            href="/families/join"
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary"
          >
            <KeyRound className="h-3.5 w-3.5" />
            انضمام
          </Link>
          <SignOutButton />
        </div>
      </header>

      {/* Today's Worships Checklist */}
      <DailyWorshipsChecklist
        familyId={activeFamily.id}
        worships={worshipsData ?? []}
        initialCompletions={completionsData ?? []}
        initialPoints={initialPoints}
        dateOptions={dateOptions}
      />

      {/* Invite Card */}
      {invite?.code && (
        <section className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs">
          <div>
            <p className="text-xs font-medium text-muted">رمز دعوة العائلة</p>
            <p
              dir="ltr"
              className="mt-1 font-mono text-lg font-bold tracking-widest text-primary"
            >
              {invite.code}
            </p>
          </div>
          <CopyInviteButton code={invite.code} familyName={activeFamily.name} />
        </section>
      )}

      {/* Members List */}
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-primary">
            أعضاء العائلة ({members?.length ?? 0})
          </h2>
          <span className="text-xs text-muted">
            دورك: {activeFamily.role === "admin" ? "مسؤول" : "عضو"}
          </span>
        </div>

        <div className="divide-y divide-border">
          {(members ?? []).map((member) => {
            const profile = Array.isArray(member.profiles)
              ? member.profiles[0]
              : member.profiles;
            const displayName = profile?.full_name || "عضو في ميثاق";
            const isAdmin = member.role === "admin";

            return (
              <div
                key={member.id}
                className="flex items-center justify-between py-3"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-background text-secondary">
                    <User className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-medium text-foreground">
                    {displayName}
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    isAdmin
                      ? "bg-primary/10 text-primary"
                      : "bg-background text-muted"
                  }`}
                >
                  {isAdmin && <Shield className="h-3 w-3" />}
                  {isAdmin ? "مسؤول" : "عضو"}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}

export default function DashboardPage(props: DashboardPageProps) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-muted">جاري التحميل...</div>
      }
    >
      <DashboardContent {...props} />
    </Suspense>
  );
}
