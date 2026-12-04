import { DashboardNav } from "@/components/dashboard/DashboardNav";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-1 flex-col pb-16 sm:pb-0">
      <DashboardNav />
      <div className="flex-1">{children}</div>
    </div>
  );
}
