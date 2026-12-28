import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

const isBrowser = typeof window !== "undefined";

/** One queue per lock name in this tab. Avoids the Navigator lock race that aborts auth. */
const authLockTails = new Map<string, Promise<void>>();

async function browserAuthLock<R>(name: string, _acquireTimeout: number, fn: () => Promise<R>): Promise<R> {
  const previous = authLockTails.get(name) ?? Promise.resolve();
  let release = () => {};
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = previous.then(
    () => current,
    () => current,
  );
  authLockTails.set(name, tail);
  await previous.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (authLockTails.get(name) === tail) authLockTails.delete(name);
  }
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: isBrowser,
    autoRefreshToken: isBrowser,
    detectSessionInUrl: isBrowser,
    ...(isBrowser ? { lock: browserAuthLock } : {}),
  },
});
