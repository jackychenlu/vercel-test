import { createBrowserClient } from '@supabase/ssr'

export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  // 允許在未設定 env 的狀態下仍可 build（會在 UI 提示）
  if (!url || !anonKey) return null
  if (!/^https?:\/\//i.test(url)) return null

  return createBrowserClient(url, anonKey)
}

