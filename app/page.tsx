'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { getNotes, createNote, deleteNote, type Note } from './actions/notes'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

export default function Home() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [notes, setNotes] = useState<Note[]>([])
  const [content, setContent] = useState('')
  const [isPending, startTransition] = useTransition()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [authedEmail, setAuthedEmail] = useState<string | null>(null)
  const [authBusy, setAuthBusy] = useState(false)

  // 載入留言列表
  const loadNotes = async () => {
    try {
      setLoading(true)
      const data = await getNotes()
      setNotes(data)
      setError(null)
    } catch (err) {
      setError('載入留言失敗，請檢查網路連線與 Supabase 設定')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let mounted = true

    if (!supabase) {
      setError('尚未設定 Supabase 環境變數：請建立 `.env.local` 並填入 URL / Anon Key')
      setLoading(false)
      return
    }

    const sb = supabase

    const checkSession = async () => {
      const { data } = await sb.auth.getSession()
      if (!mounted) return

      const email = data.session?.user.email ?? null
      setAuthedEmail(email)

      // 有登入才讀取（配合 RLS）
      if (data.session) {
        await loadNotes()
      } else {
        setNotes([])
        setLoading(false)
      }
    }

    // 初始檢查
    checkSession()

    // 監聽 auth 狀態變化
    const { data: sub } = sb.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return
      
      const email = session?.user.email ?? null
      setAuthedEmail(email)
      
      // 登入成功時，確保 loading 狀態正確並載入留言
      if (event === 'SIGNED_IN' && session) {
        setLoading(true)
        await loadNotes()
        setLoading(false)
      } else if (session) {
        await loadNotes()
      } else {
        setNotes([])
        setLoading(false)
      }
    })

    // 檢查是否從 callback 導回（URL 可能有 code 參數）
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search)
      if (urlParams.has('code')) {
        // 從 OAuth callback 導回，等待一下讓 cookies 設定完成後再檢查
        setTimeout(() => {
          checkSession()
        }, 500)
      }
    }

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [supabase])

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const trimmed = email.trim()
    if (!trimmed) return

    if (!supabase) {
      setError('尚未設定 Supabase 環境變數：請建立 `.env.local` 並填入 URL / Anon Key')
      return
    }

    setAuthBusy(true)
    try {
      const siteUrl =
        process.env.NEXT_PUBLIC_SITE_URL ??
        (typeof window !== 'undefined' ? window.location.origin : undefined)

      const { error } = await supabase.auth.signInWithOtp({
        email: trimmed,
        options: {
          // 若你在 Supabase Auth 設定了 Site URL/Redirect URL，這邊可省略
          emailRedirectTo: siteUrl ? `${siteUrl}/auth/callback` : undefined,
        },
      })
      if (error) throw error
      setError('✅ 已寄出登入連結到你的信箱（可能在垃圾信）')
    } catch (err: any) {
      setError(err?.message ?? '寄送登入郵件失敗')
    } finally {
      setAuthBusy(false)
    }
  }

  const handleGoogleSignIn = async () => {
    if (!supabase) {
      setError('尚未設定 Supabase 環境變數：請建立 `.env.local` 並填入 URL / Anon Key')
      return
    }

    setAuthBusy(true)
    setError(null)
    try {
      const siteUrl =
        process.env.NEXT_PUBLIC_SITE_URL ??
        (typeof window !== 'undefined' ? window.location.origin : undefined)

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: siteUrl ? `${siteUrl}/auth/callback` : undefined,
        },
      })
      if (error) throw error
      // 注意：signInWithOAuth 會自動導向到 Google，所以這裡不會繼續執行
    } catch (err: any) {
      setError(err?.message ?? 'Google 登入失敗')
      setAuthBusy(false)
    }
  }

  const handleSignOut = async () => {
    if (!supabase) return
    setAuthBusy(true)
    try {
      await supabase.auth.signOut()
    } finally {
      setAuthBusy(false)
    }
  }

  // 儲存留言
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!content.trim()) return

    startTransition(async () => {
      const result = await createNote(content)
      if (result.success) {
        setContent('')
        await loadNotes() // 重新載入列表
      } else {
        setError(result.error || '儲存失敗')
      }
    })
  }

  // 刪除留言
  const handleDelete = async (id: string) => {
    if (!confirm('確定要刪除這則留言嗎？')) return

    startTransition(async () => {
      const result = await deleteNote(id)
      if (result.success) {
        await loadNotes() // 重新載入列表
      } else {
        setError(result.error || '刪除失敗')
      }
    })
  }

  // 格式化时间
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString('zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <main className="container">
      <div className="card">
        <h1>💭 個人私密心情留言板</h1>
        <p className="subtitle">記錄你的心情，只屬於你的私密空間</p>

        {/* 登入區 */}
        <div className="auth">
          {authedEmail ? (
            <div className="auth-row">
              <div className="auth-info">
                已登入：<b>{authedEmail}</b>
              </div>
              <button onClick={handleSignOut} className="button secondary" disabled={authBusy}>
                {authBusy ? '處理中...' : '登出'}
              </button>
            </div>
          ) : (
            <div className="auth-options">
              {/* Google 登入（推薦） */}
              <button
                onClick={handleGoogleSignIn}
                className="button google-button"
                disabled={authBusy || !supabase}
              >
                {authBusy ? '處理中...' : '🔵 使用 Google 登入'}
              </button>

              {/* 分隔線 */}
              <div className="auth-divider">
                <span>或</span>
              </div>

              {/* Email OTP 登入（備選） */}
              <form onSubmit={handleSendOtp} className="auth-row">
                <input
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="輸入 Email 以接收登入連結"
                  type="email"
                  autoComplete="email"
                  disabled={authBusy || !supabase}
                />
                <button className="button" disabled={authBusy || !email.trim()}>
                  {authBusy ? '寄送中...' : '📩 寄送登入連結'}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* 輸入表單 */}
        <form onSubmit={handleSubmit} className="form">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="寫下你的心情…"
            className="textarea"
            rows={4}
            disabled={isPending || !authedEmail}
          />
          <button
            type="submit"
            disabled={isPending || !content.trim() || !authedEmail}
            className="button"
          >
            {isPending ? '儲存中...' : '💾 儲存留言'}
          </button>
          {!authedEmail && (
            <div className="hint">請先登入後再新增／讀取留言（配合 Supabase RLS 私密隔離）。</div>
          )}
        </form>

        {/* 錯誤提示 */}
        {error && (
          <div className="error-message">
            ⚠️ {error}
          </div>
        )}

        {/* 留言列表 */}
        <div className="notes-section">
          <h2>我的留言 ({notes.length})</h2>
          {loading ? (
            <div className="loading">載入中...</div>
          ) : notes.length === 0 ? (
            <div className="empty-state">
              <p>還沒有留言，寫下第一則心情吧！</p>
            </div>
          ) : (
            <div className="notes-list">
              {notes.map((note) => (
                <div key={note.id} className="note-card">
                  <div className="note-content">{note.content}</div>
                  <div className="note-footer">
                    <span className="note-date">{formatDate(note.created_at)}</span>
                    <button
                      onClick={() => handleDelete(note.id)}
                      disabled={isPending}
                      className="delete-button"
                    >
                      🗑️ 刪除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        .container {
          max-width: 800px;
          margin: 0 auto;
        }

        .card {
          background: white;
          border-radius: 16px;
          padding: 2rem;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
        }

        h1 {
          font-size: 2rem;
          margin-bottom: 0.5rem;
          color: #333;
        }

        .subtitle {
          color: #666;
          margin-bottom: 2rem;
          font-size: 1rem;
        }

        .form {
          margin-bottom: 2rem;
        }

        .auth {
          margin: 1.25rem 0 1.5rem;
          padding: 1rem;
          background: #f6f7ff;
          border: 1px solid #e6e8ff;
          border-radius: 12px;
        }

        .auth-options {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .auth-row {
          display: grid;
          grid-template-columns: 1fr auto;
          gap: 0.75rem;
          align-items: center;
        }

        .auth-info {
          color: #333;
        }

        .google-button {
          background: white;
          color: #333;
          border: 2px solid #e0e0e0;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
        }

        .google-button:hover:not(:disabled) {
          background: #f9f9f9;
          border-color: #4285f4;
          box-shadow: 0 2px 8px rgba(66, 133, 244, 0.2);
        }

        .auth-divider {
          display: flex;
          align-items: center;
          text-align: center;
          color: #999;
          font-size: 0.875rem;
        }

        .auth-divider::before,
        .auth-divider::after {
          content: '';
          flex: 1;
          border-bottom: 1px solid #e0e0e0;
        }

        .auth-divider span {
          padding: 0 1rem;
        }

        .input {
          width: 100%;
          padding: 0.875rem 1rem;
          border: 2px solid #e0e0e0;
          border-radius: 8px;
          font-size: 1rem;
        }

        .input:focus {
          outline: none;
          border-color: #667eea;
        }

        .hint {
          margin-top: 0.75rem;
          font-size: 0.9rem;
          color: #666;
        }

        .textarea {
          width: 100%;
          padding: 1rem;
          border: 2px solid #e0e0e0;
          border-radius: 8px;
          font-size: 1rem;
          font-family: inherit;
          resize: vertical;
          transition: border-color 0.2s;
        }

        .textarea:focus {
          outline: none;
          border-color: #667eea;
        }

        .textarea:disabled {
          background-color: #f5f5f5;
          cursor: not-allowed;
        }

        .button {
          width: 100%;
          margin-top: 1rem;
          padding: 0.875rem 1.5rem;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          border-radius: 8px;
          font-size: 1rem;
          font-weight: 600;
          cursor: pointer;
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .button.secondary {
          width: auto;
          margin-top: 0;
          background: #222;
        }

        .button:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
        }

        .button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .error-message {
          padding: 1rem;
          background-color: #fee;
          border: 1px solid #fcc;
          border-radius: 8px;
          color: #c33;
          margin-bottom: 1rem;
        }

        .notes-section {
          margin-top: 2rem;
        }

        .notes-section h2 {
          font-size: 1.5rem;
          margin-bottom: 1rem;
          color: #333;
        }

        .loading,
        .empty-state {
          text-align: center;
          padding: 2rem;
          color: #999;
        }

        .notes-list {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .note-card {
          background: #f9f9f9;
          border: 1px solid #e0e0e0;
          border-radius: 8px;
          padding: 1.25rem;
          transition: box-shadow 0.2s;
        }

        .note-card:hover {
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }

        .note-content {
          font-size: 1rem;
          line-height: 1.6;
          color: #333;
          margin-bottom: 0.75rem;
          white-space: pre-wrap;
          word-break: break-word;
        }

        .note-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding-top: 0.75rem;
          border-top: 1px solid #e0e0e0;
        }

        .note-date {
          font-size: 0.875rem;
          color: #999;
        }

        .delete-button {
          padding: 0.5rem 1rem;
          background: #ff4444;
          color: white;
          border: none;
          border-radius: 6px;
          font-size: 0.875rem;
          cursor: pointer;
          transition: background-color 0.2s;
        }

        .delete-button:hover:not(:disabled) {
          background: #cc0000;
        }

        .delete-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        @media (max-width: 768px) {
          .card {
            padding: 1.5rem;
          }

          h1 {
            font-size: 1.5rem;
          }

          .auth-row {
            grid-template-columns: 1fr;
          }

          .note-footer {
            flex-direction: column;
            align-items: flex-start;
            gap: 0.5rem;
          }

          .delete-button {
            width: 100%;
          }
        }
      `}</style>
    </main>
  )
}
