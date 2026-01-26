'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { getSiteUrl } from '@/lib/utils'
import { ERROR_MESSAGES } from '@/lib/constants'

export default function LoginPage() {
  const router = useRouter()
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [error, setError] = useState<string | null>(null)
  const [authBusy, setAuthBusy] = useState(false)

  useEffect(() => {
    if (!supabase) {
      setError('尚未設定 Supabase 環境變數：請建立 `.env.local` 並填入 URL / Anon Key')
      return
    }

    // 檢查是否已登入，如果已登入則重定向到首頁
    const checkSession = async () => {
      const { data } = await supabase.auth.getSession()
      if (data.session) {
        router.push('/')
      }
    }

    checkSession()

    // 監聽 auth 狀態變化
    const { data: sub } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session) {
        router.push('/')
      }
    })

    return () => {
      sub.subscription.unsubscribe()
    }
  }, [supabase, router])

  const handleGoogleSignIn = async () => {
    if (!supabase) {
      setError('尚未設定 Supabase 環境變數：請建立 `.env.local` 並填入 URL / Anon Key')
      return
    }

    setAuthBusy(true)
    setError(null)
    try {
      const siteUrl = getSiteUrl()
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: siteUrl ? `${siteUrl}/auth/callback` : undefined,
        },
      })
      if (error) throw error
      // 注意：signInWithOAuth 會自動導向到 Google，所以這裡不會繼續執行
    } catch (err: any) {
      setError(err?.message ?? ERROR_MESSAGES.GOOGLE_SIGNIN_FAILED)
      setAuthBusy(false)
    }
  }

  return (
    <main className="container">
      <div className="card">
        <h1>🔐 登入</h1>
        <p className="subtitle">請登入以使用留言板功能</p>

        <div className="auth-section">
          <button
            onClick={handleGoogleSignIn}
            className="button google-button"
            disabled={authBusy || !supabase}
          >
            {authBusy ? '處理中...' : '🔵 使用 Google 登入'}
          </button>
        </div>

        {error && (
          <div className="error-message">
            ⚠️ {error}
          </div>
        )}
      </div>

      <style jsx>{`
        .container {
          max-width: 500px;
          margin: 0 auto;
          padding: 2rem 1rem;
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .card {
          background: white;
          border-radius: 16px;
          padding: 3rem 2rem;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
          width: 100%;
        }

        h1 {
          font-size: 2rem;
          margin-bottom: 0.5rem;
          color: #333;
          text-align: center;
        }

        .subtitle {
          color: #666;
          margin-bottom: 2rem;
          font-size: 1rem;
          text-align: center;
        }

        .auth-section {
          margin: 2rem 0;
        }

        .google-button {
          width: 100%;
          padding: 1rem 1.5rem;
          background: white;
          color: #333;
          border: 2px solid #e0e0e0;
          border-radius: 8px;
          font-size: 1rem;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          transition: all 0.2s;
        }

        .google-button:hover:not(:disabled) {
          background: #f9f9f9;
          border-color: #4285f4;
          box-shadow: 0 2px 8px rgba(66, 133, 244, 0.2);
        }

        .google-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .error-message {
          margin-top: 1rem;
          padding: 1rem;
          background-color: #fee;
          border: 1px solid #fcc;
          border-radius: 8px;
          color: #c33;
        }

        @media (max-width: 768px) {
          .card {
            padding: 2rem 1.5rem;
          }

          h1 {
            font-size: 1.5rem;
          }
        }
      `}</style>
    </main>
  )
}
