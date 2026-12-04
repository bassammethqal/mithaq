"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  CheckSquare,
  PlusCircle,
  Calendar,
  Trophy,
  User,
} from "lucide-react";

export function DashboardNav() {
  const pathname = usePathname();

  const links = [
    { href: "/dashboard", label: "عباداتي", icon: CheckSquare },
    {
      href: "/dashboard/worships",
      label: "إدارة الطاعات",
      shortLabel: "+ طاعة",
      icon: PlusCircle,
    },
    { href: "/dashboard/programs", label: "البرامج الإيمانية", shortLabel: "البرامج", icon: Calendar },
    { href: "/dashboard/leaderboard", label: "المنافسة", icon: Trophy },
    { href: "/dashboard/profile", label: "حسابي", icon: User },
  ];

  return (
    <>
      {/* Desktop Top Navigation */}
      <nav
        aria-label="التنقل الرئيسي"
        className="sticky top-0 z-20 hidden border-b border-border bg-surface/90 backdrop-blur-sm sm:block"
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-lg font-bold text-primary"
          >
            <Image
              src="/logo.png?v=2"
              alt="شعار ميثاق"
              width={32}
              height={32}
              unoptimized
              className="rounded-lg"
            />
            <span>ميثاق</span>
          </Link>

          <div className="flex items-center gap-1.5">
            {links.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-primary text-white"
                      : "text-muted hover:bg-background hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="التنقل السفلي"
        className="fixed right-0 bottom-0 left-0 z-20 border-t border-border bg-surface/95 backdrop-blur-sm sm:hidden"
      >
        <div className="grid grid-cols-5 gap-1 px-2 py-2">
          {links.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1 text-[10px] font-semibold ${
                  active ? "text-primary" : "text-muted"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.shortLabel ?? item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
