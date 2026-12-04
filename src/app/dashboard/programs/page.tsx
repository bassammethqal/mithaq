import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ProgramManager } from "@/components/programs/ProgramManager";

interface ProgramsPageProps {
  searchParams: Promise<{ family?: string }>;
}

async function ProgramsContent({ searchParams }: ProgramsPageProps) {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { family: requestedFamilyId } = await searchParams;

  const { data: memberships } = await supabase
    .from("family_members")
    .select("family_id, role, families(id, name)")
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

  const todayDate = new Date().toISOString().slice(0, 10);

  const { data: programsData } = await supabase
    .from("programs")
    .select("id, title, description, start_date, end_date, is_active")
    .eq("family_id", active.family_id)
    .order("start_date", { ascending: false });

  const { data: worshipsData } = await supabase
    .from("worships")
    .select("id, title")
    .eq("family_id", active.family_id)
    .eq("is_active", true)
    .eq("is_private", false);

  const { data: membersData } = await supabase
    .from("family_members")
    .select("user_id, profiles(full_name)")
    .eq("family_id", active.family_id)
    .eq("is_active", true);

  const worshipOptions = (worshipsData ?? []).map((w) => ({
    id: w.id,
    label: w.title,
  }));

  const memberOptions = (membersData ?? []).map((m) => {
    const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
    return {
      id: m.user_id,
      label: p?.full_name || "عضو",
    };
  });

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
        <h1 className="text-2xl font-bold text-primary">
          البرامج الإيمانية — {fam?.name ?? "العائلة"}
        </h1>
      </div>

      <ProgramManager
        familyId={active.family_id}
        isAdmin={active.role === "admin"}
        initialPrograms={programsData ?? []}
        worships={worshipOptions}
        members={memberOptions}
        todayDate={todayDate}
      />
    </main>
  );
}

export default function ProgramsPage(props: ProgramsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-muted">جاري التحميل...</div>
      }
    >
      <ProgramsContent {...props} />
    </Suspense>
  );
}
