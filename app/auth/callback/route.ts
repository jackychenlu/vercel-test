import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

export async function GET(request: NextRequest) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  // 沒有 code 或未設定環境變數：直接回首頁
  if (!code || !supabaseUrl || !supabaseAnonKey) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  const response = NextResponse.redirect(new URL('/', request.url))

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options)
        })
      },
    },
  })

  // 將 URL 上的 code 交換成 session，並寫入 cookies（給 Server Actions / RLS 用）
  const { error } = await supabase.auth.exchangeCodeForSession(code)

  if (error) {
    console.error('Exchange code for session error:', error)
    // 如果有錯誤，導回首頁並帶上錯誤參數
    return NextResponse.redirect(new URL('/?error=auth_failed', request.url))
  }

  // 成功後導回首頁，前端會透過 onAuthStateChange 自動更新狀態
  return response
}

