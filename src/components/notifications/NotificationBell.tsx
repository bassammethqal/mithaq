"use client";

import { useEffect, useState } from "react";
import { Bell, Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data } = await supabase
        .from("notifications")
        .select("id, title, body, is_read, created_at")
        .order("created_at", { ascending: false })
        .limit(10);

      if (data) setItems(data);
    }
    void load();
  }, []);

  const unreadCount = items.filter((n) => !n.is_read).length;

  async function markAllRead() {
    const unreadIds = items.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    const supabase = createClient();
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .in("id", unreadIds);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="التنبيهات"
        className="relative inline-flex items-center justify-center rounded-xl border border-border bg-surface p-2 text-foreground hover:border-primary"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -left-1 flex h-4 w-4 items-center justify-center rounded-full bg-warning text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-0 top-11 z-30 w-72 rounded-2xl border border-border bg-surface p-4 shadow-md">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold text-primary">التنبيهات</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-secondary hover:underline"
              >
                <Check className="h-3 w-3" />
                تحديد الكل كمقروء
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted">
              لا توجد تنبيهات جديدة
            </p>
          ) : (
            <div className="max-h-60 space-y-2 overflow-y-auto">
              {items.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl p-2.5 text-xs ${
                    n.is_read ? "bg-background/40" : "bg-primary/5"
                  }`}
                >
                  <p className="font-semibold text-foreground">{n.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted">{n.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
