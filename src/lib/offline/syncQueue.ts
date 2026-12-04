import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export interface SyncMutation {
  id: string;
  type: "record" | "cancel";
  familyId: string;
  worshipId: string;
  targetDate: string;
  idempotencyKey: string;
  completionId?: string;
  createdAt?: number;
}

const QUEUE_KEY = "mithaq_sync_queue_v1";

export function getSyncQueue(): SyncMutation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as SyncMutation[]) : [];
  } catch {
    return [];
  }
}

export function saveSyncQueue(queue: SyncMutation[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota errors
  }
}

export function enqueueSyncMutation(mutation: SyncMutation) {
  const queue = getSyncQueue();
  queue.push({ ...mutation, createdAt: mutation.createdAt ?? Date.now() });
  saveSyncQueue(queue);
}

export async function flushSyncQueue(
  supabase: SupabaseClient<Database>
): Promise<{ synced: number; remaining: number }> {
  const queue = getSyncQueue();
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  const remaining: SyncMutation[] = [];
  let synced = 0;

  for (const item of queue) {
    try {
      if (item.type === "record") {
        const { error } = await supabase.rpc("record_worship_completion", {
          p_family_id: item.familyId,
          p_worship_id: item.worshipId,
          p_log_date: item.targetDate,
          p_idempotency_key: item.idempotencyKey,
        });
        if (error && !error.message.includes("duplicate")) {
          remaining.push(item);
        } else {
          synced++;
        }
      } else if (item.type === "cancel" && item.completionId) {
        const { error } = await supabase.rpc("cancel_worship_completion", {
          p_completion_id: item.completionId,
        });
        if (error) {
          remaining.push(item);
        } else {
          synced++;
        }
      }
    } catch {
      remaining.push(item);
    }
  }

  saveSyncQueue(remaining);
  return { synced, remaining: remaining.length };
}
