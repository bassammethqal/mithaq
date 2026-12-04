import { CheckCircle2, Clock, Sparkles } from "lucide-react";

interface SampleWorshipCardProps {
  title: string;
  category: string;
  points: number;
  status: "completed" | "pending_sync";
}

export function SampleWorshipCard({
  title,
  category,
  points,
  status,
}: SampleWorshipCardProps) {
  const isCompleted = status === "completed";

  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-4 shadow-xs transition-colors hover:border-secondary/40">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
            isCompleted
              ? "bg-success/10 text-success"
              : "bg-warning/15 text-warning"
          }`}
        >
          {isCompleted ? (
            <CheckCircle2 className="h-6 w-6" />
          ) : (
            <Clock className="h-6 w-6" />
          )}
        </div>

        <div className="space-y-1">
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="rounded-md bg-background px-2 py-0.5 font-medium text-secondary">
              {category}
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1 text-primary font-medium">
              <Sparkles className="h-3.5 w-3.5 text-warning" />
              {points} نقاط
            </span>
          </div>
        </div>
      </div>

      <span
        className={`rounded-full px-3 py-1 text-xs font-medium ${
          isCompleted
            ? "bg-success/10 text-success"
            : "bg-warning/15 text-warning"
        }`}
      >
        {isCompleted ? "مكتمل ومزامن" : "قيد المزامنة"}
      </span>
    </div>
  );
}
