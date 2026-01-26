import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('缺少 Supabase 環境變數設定！請檢查 `.env.local` 檔案')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
