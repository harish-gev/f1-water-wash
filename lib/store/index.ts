import "server-only";

import { LocalStore } from "@/lib/store/local";
import {
  SupabaseStore,
  hasPartialSupabaseConfig,
  isSupabaseConfigured,
} from "@/lib/store/supabase";
import { StoreError, type DataStore } from "@/lib/store/types";

const globalForStore = globalThis as typeof globalThis & {
  __f1Store?: DataStore;
};

export function getStore(): DataStore {
  if (globalForStore.__f1Store) return globalForStore.__f1Store;

  if (isSupabaseConfigured()) {
    globalForStore.__f1Store = new SupabaseStore();
    return globalForStore.__f1Store;
  }
  if (hasPartialSupabaseConfig()) {
    throw new StoreError(
      "INTERNAL",
      "Supabase configuration is incomplete. Set both NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, or leave both blank for local preview.",
    );
  }
  globalForStore.__f1Store = new LocalStore();
  return globalForStore.__f1Store;
}

export function isLocalFallback(): boolean {
  return !isSupabaseConfigured() && !hasPartialSupabaseConfig();
}

export { StoreError };
export type { DataStore };
