'use client'

import { useEffect, useMemo, useState, useTransition, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { getNotes, createNote, deleteNote, ensureProfile } from './actions/notes'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { formatDateTime } from '@/lib/utils'
import { ERROR_MESSAGES, REAL_TIME_CHANNEL } from '@/lib/constants'
import type { Note } from '@/types'

export default function Home() {
  const router = useRouter()
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])
  const [notes, setNotes] = useState<Note[]>([])
  const [content, setContent] = useState('')
  const [isPending, startTransition] = useTransition()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [authedEmail, setAuthedEmail] = useState<string | null>(null)

  // 載入留言列表
  const loadNotes = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true)
      }
      const data = await getNotes()
      setNotes(data)
      setError(null)
    } catch (err) {
      setError(ERROR_MESSAGES.NETWORK_ERROR)
      console.error(err)
    } finally {
      if (showLoading) {
        setLoading(false)
      }
    }
  }, [])

  // 使用 useRef 跟踪是否已加载，避免页面切换时重复请求
  const hasLoadedRef = useRef(false)

  useEffect(() => {
    let mounted = true
    let isLoading = false

    if (!supabase) {
      setError(ERROR_MESSAGES.SUPABASE_NOT_CONFIGURED)
      setLoading(false)
      return
    }

    // 初始檢查 session（只在沒有加載過時才加載）
    const initialCheck = async () => {
      // 如果已經加載過，不重新加載（依賴 Real-time 更新）
      if (hasLoadedRef.current) {
        const { data } = await supabase.auth.getSession()
        if (!mounted) return
        const email = data.session?.user.email ?? null
        setAuthedEmail(email)
        if (data.session) {
          setLoading(false)
          ensureProfile().catch(console.error)
        } else {
          router.push('/login')
          setNotes([])
          setLoading(false)
          hasLoadedRef.current = false
        }
        return
      }

      const { data } = await supabase.auth.getSession()
      if (!mounted) return

      const email = data.session?.user.email ?? null
      setAuthedEmail(email)

      if (data.session) {
        setLoading(true)
        try {
          await ensureProfile()
          await loadNotes(true)
          hasLoadedRef.current = true
        } finally {
          setLoading(false)
        }
      } else {
        router.push('/login')
        setNotes([])
        setLoading(false)
        hasLoadedRef.current = false
      }
    }

    // 執行初始檢查
    initialCheck()

    // 監聽 auth 狀態變化（只在真正需要時才重新加載）
    let isInitialAuthEvent = true
    const { data: authSub } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return

      // 防止重複請求
      if (isLoading) return

      // 忽略初始事件（INITIAL_SESSION），因為 initialCheck 已經處理了
      if (isInitialAuthEvent) {
        isInitialAuthEvent = false
        // 只更新 email，不重新加載
        if (session) {
          const email = session.user.email ?? null
          setAuthedEmail(email)
        }
        return
      }

      const email = session?.user.email ?? null
      setAuthedEmail(email)

      if (session) {
        // 只在登入時才重新加載，其他情況（如頁面切換、TOKEN_REFRESHED）不重新加載
        if (event === 'SIGNED_IN') {
          // 如果已經加載過，不重新加載
          if (hasLoadedRef.current) {
            ensureProfile().catch(console.error)
            return
          }

          isLoading = true
          setLoading(true)
          try {
            await ensureProfile()
            await loadNotes(true)
            hasLoadedRef.current = true
          } finally {
            setLoading(false)
            isLoading = false
          }
        }
        // 其他事件（如 TOKEN_REFRESHED）不重新加載，依賴 Real-time
      } else {
        // 登出時重定向到登入頁
        router.push('/login')
        setNotes([])
        setLoading(false)
        hasLoadedRef.current = false
        isLoading = false
      }
    })

    return () => {
      mounted = false
      authSub.subscription.unsubscribe()
    }
  }, [supabase, router, loadNotes])

  // Real-time 訂閱：監聽 notes 表的變化（只在用戶登入後建立）
  useEffect(() => {
    if (!supabase || !authedEmail) return

    console.log('🔔 建立 Real-time 訂閱...')

    const channel = supabase
      .channel(REAL_TIME_CHANNEL, {
        config: {
          broadcast: { self: true }, // 允許接收自己發送的事件
        },
      })
      .on(
        'postgres_changes',
        {
          event: '*', // INSERT, UPDATE, DELETE
          schema: 'public',
          table: 'notes',
        },
        async (payload) => {
          console.log('📨 Real-time 收到更新:', payload.eventType, payload)
          // 背景更新，不顯示 loading 狀態
          // Real-time 會自動推送變化，這裡只需要更新本地狀態
          await loadNotes(false)
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('✅ Real-time 訂閱成功，現在可以接收即時更新')
        } else if (status === 'CHANNEL_ERROR') {
          console.error('❌ Real-time 訂閱失敗:', status)
        } else if (status === 'TIMED_OUT') {
          console.warn('⚠️ Real-time 訂閱超時')
        } else if (status === 'CLOSED') {
          console.log('🔴 Real-time 訂閱已關閉')
        } else {
          console.log('ℹ️ Real-time 訂閱狀態:', status)
        }
      })

    return () => {
      console.log('🔌 取消 Real-time 訂閱')
      supabase.removeChannel(channel)
    }
  }, [supabase, authedEmail, loadNotes])

  const handleSignOut = async () => {
    if (!supabase) return
    try {
      await supabase.auth.signOut()
      router.push('/login')
    } catch (err: any) {
      setError(err?.message ?? ERROR_MESSAGES.LOGOUT_FAILED)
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
        // Real-time 會自動更新，不需要手動重新載入
      } else {
        setError(result.error || ERROR_MESSAGES.SAVE_FAILED)
      }
    })
  }

  // 刪除留言
  const handleDelete = async (id: string) => {
    if (!confirm('確定要刪除這則留言嗎？')) return

    startTransition(async () => {
      const result = await deleteNote(id)
      if (result.success) {
        // Real-time 會自動更新，不需要手動重新載入
      } else {
        setError(result.error || ERROR_MESSAGES.DELETE_FAILED)
      }
    })
  }


  return (
    <main className="container">
      {/* 右上角账号信息 */}
      {authedEmail && (
        <div className="user-info">
          <span className="user-email">{authedEmail}</span>
          <button onClick={handleSignOut} className="button secondary">
            登出
          </button>
        </div>
      )}

      <div className="card">
        <div className="header">
          <h1>💭 個人私密心情留言板</h1>
          <p className="subtitle">記錄你的心情，只屬於你的私密空間</p>
        </div>

        {/* 輸入表單 */}
        <form onSubmit={handleSubmit} className="form">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="寫下你的心情…"
            className="textarea"
            rows={4}
            disabled={isPending}
          />
          <button
            type="submit"
            disabled={isPending || !content.trim()}
            className="button"
          >
            {isPending ? '儲存中...' : '💾 儲存留言'}
          </button>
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
                    <div className="note-meta">
                      {note.user_email && (
                        <span className="note-author">👤 {note.user_email}</span>
                      )}
                      <span className="note-date">{formatDateTime(note.created_at)}</span>
                    </div>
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
          position: relative;
        }

        .user-info {
          position: fixed;
          top: 1rem;
          right: 1rem;
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.5rem 1rem;
          background: white;
          border: 1px solid #e6e8ff;
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
          z-index: 1000;
        }

        .user-email {
          font-size: 0.875rem;
          color: #333;
          font-weight: 500;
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
          margin-bottom: 1rem;
          font-size: 1rem;
        }

        .header {
          margin-bottom: 2rem;
        }

        .form {
          margin-bottom: 2rem;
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
          padding: 0.5rem 1rem;
          background: #222;
          font-size: 0.875rem;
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

        .note-meta {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
        }

        .note-author {
          font-size: 0.875rem;
          color: #667eea;
          font-weight: 500;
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

          .user-info {
            position: fixed;
            top: 0.5rem;
            right: 0.5rem;
            left: 0.5rem;
            flex-direction: row;
            justify-content: space-between;
            padding: 0.5rem 0.75rem;
          }

          .user-email {
            font-size: 0.75rem;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            max-width: 150px;
          }

          .user-info .button.secondary {
            padding: 0.4rem 0.75rem;
            font-size: 0.75rem;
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
