import { createServerClient } from "@supabase/ssr";
import { createClient as createStatelessClient, type SupabaseClient } from "@supabase/supabase-js";
import { AsyncLocalStorage } from "node:async_hooks";
import { cookies } from "next/headers";
import { getSupabasePublicConfig } from "@/lib/supabase/env";
import { supabaseAuthCookieOptions } from "@/lib/supabase/cookie-options";
import type { Database } from "@/lib/supabase/database";

// Scoped exclusively to public spectator snapshot reads. No cookies or service role.
const publicReadScope = new AsyncLocalStorage<SupabaseClient<Database>>();

export async function withAnonymousPublicRead<T>(read: () => Promise<T>, timeoutMs = 12_000): Promise<T> {
  const { url, publishableKey } = getSupabasePublicConfig();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let failed = false;
  const supabase = createStatelessClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (input, init) => {
        try {
          const signal = init?.signal
            ? AbortSignal.any([controller.signal, init.signal])
            : controller.signal;
          const response = await fetch(input, { ...init, signal, cache: "no-store" });
          if (response.status >= 500 || response.status === 429 || response.status === 408) failed = true;
          return response;
        } catch (error) {
          failed = true;
          throw error;
        }
      },
    },
  });
  try {
    const data = await publicReadScope.run(supabase, read);
    if (failed || controller.signal.aborted) throw new Error("Public live snapshot upstream unavailable");
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function createClient() {
  const publicClient = publicReadScope.getStore();
  if (publicClient) return publicClient;
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabasePublicConfig();

  return createServerClient<Database>(url, publishableKey, {
    cookieOptions: supabaseAuthCookieOptions,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component. Proxy refreshes the session.
        }
      },
    },
  });
}
