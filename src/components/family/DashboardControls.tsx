"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function CopyInviteButton({
  code,
  familyName,
}: {
  code: string;
  familyName?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const joinUrl = `${window.location.origin}/families/join?code=${code}`;
    const familyLabel = familyName ? `«${familyName}»` : "عائلتنا";
    const message = [
      "السلام عليكم ورحمة الله وبركاته 🌿",
      `ندعوك للانضمام إلى ${familyLabel} في تطبيق «ميثاق» لمتابعة العبادات اليومية والمنافسة الإيمانية.`,
      "",
      `🔗 رابط الانضمام المباشر:\n${joinUrl}`,
      "",
      `🔑 رمز الدعوة: ${code}`,
    ].join("\n");

    await navigator.clipboard.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-surface"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-success" />
          تم نسخ الدعوة
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          نسخ رسالة الدعوة
        </>
      )}
    </button>
  );
}

export function FamilySwitcher({
  families,
  activeFamilyId,
}: {
  families: { id: string; name: string }[];
  activeFamilyId: string;
}) {
  const router = useRouter();

  if (families.length <= 1) return null;

  return (
    <select
      aria-label="تبديل العائلة"
      value={activeFamilyId}
      onChange={(e) => router.push(`/dashboard?family=${e.target.value}`)}
      className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground outline-none focus:border-primary"
    >
      {families.map((f) => (
        <option key={f.id} value={f.id}>
          {f.name}
        </option>
      ))}
    </select>
  );
}

export function SignOutButton() {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:text-foreground"
    >
      <LogOut className="h-3.5 w-3.5" />
      خروج
    </button>
  );
}
