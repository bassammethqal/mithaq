import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { AdminWorshipManager } from "@/components/worship/AdminWorshipManager";

interface ManageWorshipsPageProps {
  searchParams: Promise<{ family?: string }>;
}

async function ManageWorshipsContent({
  searchParams,
}: ManageWorshipsPageProps) {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { family: requestedFamilyId } = await searchParams;

  const { data: memberships } = await supabase
    .from("family_members")
    .select("family_id, role, families(id, name)")
    .eq("user_id", user.id)
    .eq("is_active", true);

  const adminFamilies = (memberships ?? []).filter((m) => m.role === "admin");

  if (adminFamilies.length === 0) {
    redirect("/dashboard");
  }

  const activeMembership =
    adminFamilies.find((m) => m.family_id === requestedFamilyId) ??
    adminFamilies[0];

  const familyObj = Array.isArray(activeMembership.families)
    ? activeMembership.families[0]
    : activeMembership.families;

  const { data: worshipsData } = await supabase
    .from("worships")
    .select("id, title, description, category, points, is_private, is_active")
    .eq("family_id", activeMembership.family_id)
    .order("created_at", { ascending: false });

  const { data: membersData } = await supabase
    .from("family_members")
    .select("user_id, profiles(full_name)")
    .eq("family_id", activeMembership.family_id)
    .eq("is_active", true);

  const memberOptions = (membersData ?? []).map((m) => {
    const profile = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
    return {
      user_id: m.user_id,
      full_name: profile?.full_name ?? "عضو",
    };
  });

  const initialWorships = (worshipsData ?? []).map((w) => ({
    ...w,
    frequency: "daily" as const,
  }));

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <Link
            href={`/dashboard?family=${activeMembership.family_id}`}
            className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-primary"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            العودة للوحة التحكم
          </Link>
          <h1 className="text-2xl font-bold text-primary">
            إدارة عبادات {familyObj?.name ?? "العائلة"}
          </h1>
        </div>
      </div>

      <AdminWorshipManager
        familyId={activeMembership.family_id}
        userId={user.id}
        initialWorships={initialWorships}
        members={memberOptions}
      />
    </main>
  );
}

export default function ManageWorshipsPage(props: ManageWorshipsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-muted">جاري التحميل...</div>
      }
    >
      <ManageWorshipsContent {...props} />
    </Suspense>
  );
}
