import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { BookOpen, ShieldCheck, Users, LogIn, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

async function AuthRedirectCheck() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  return null;
}

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-12">
      <Suspense fallback={null}>
        <AuthRedirectCheck />
      </Suspense>

      {/* Header / Brand Identity */}
      <header className="mb-10 rounded-3xl border border-border bg-surface p-8 text-center shadow-sm sm:p-10">
        <Image
          src="/logo.png?v=2"
          alt="شعار ميثاق"
          width={80}
          height={80}
          unoptimized
          className="mx-auto mb-4 rounded-2xl"
          priority
        />
        <h1 className="text-4xl font-bold tracking-tight text-primary sm:text-5xl">
          ميثاق
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
          رفيق العائلة لمتابعة العبادات اليومية والموسمية، وتعزيز التنافس
          الإيجابي في بيئة هادئة وخاصة.
        </p>

        <div className="flex flex-col items-center justify-center gap-3 pt-6 sm:flex-row">
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-xs transition-all hover:opacity-95 active:scale-[0.99] sm:w-auto"
          >
            <LogIn className="h-4 w-4" />
            تسجيل الدخول
          </Link>
          <Link
            href="/signup"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:border-primary sm:w-auto"
          >
            <UserPlus className="h-4 w-4" />
            إنشاء حساب جديد
          </Link>
        </div>
      </header>

      {/* Core Pillars */}
      <section className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-surface p-4">
          <Users className="mb-2 h-5 w-5 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">
            بيئة عائلية خاصة
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            عزل تام لبيانات كل عائلة مع دعم تعدد العائلات.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <BookOpen className="mb-2 h-5 w-5 text-secondary" />
          <h2 className="text-sm font-semibold text-foreground">
            تحفيز لا مقياس إيمان
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            النقاط وسيلة تشجيع وبث لروح التنافس الإيجابي فقط.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <ShieldCheck className="mb-2 h-5 w-5 text-success" />
          <h2 className="text-sm font-semibold text-foreground">
            يعمل دون اتصال
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            تسجيل فوري للإنجازات ومزامنة تلقائية عند عودة الإنترنت.
          </p>
        </div>
      </section>
    </main>
  );
}
