'use client'

import { useEffect, useMemo, useState, useTransition, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { getNotes, createNote, updateNote, deleteNote, ensureProfile } from './actions/notes'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { formatDateTime } from '@/lib/utils'
import { ERROR_MESSAGES, REAL_TIME_CHANNEL } from '@/lib/constants'
import { filterNotes } from '@/lib/notes'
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
  const [userId, setUserId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [onlyMine, setOnlyMine] = useState(false)
  const [editing, setEditing] = useState<{ id: string; content: string } | null>(null)

  const visibleNotes = useMemo(
    () => filterNotes(notes, query, onlyMine ? userId : null),
    [notes, query, onlyMine, userId]
  )

  const loadNotes = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true)
      }
      const result = await getNotes()
      if (result.error) {
        // 重新整理失敗時保留畫面上已有的留言
        setError(result.error)
        return
      }
      setNotes(result.notes)
      setError(null)
    } catch (err) {
      setError(ERROR_MESSAGES.NETWORK_ERROR)
    } finally {
      if (showLoading) {
        setLoading(false)
      }
    }
  }, [])

  const hasLoadedRef = useRef(false)

  useEffect(() => {
    let mounted = true
    let isLoading = false

    if (!supabase) {
      setError(ERROR_MESSAGES.SUPABASE_NOT_CONFIGURED)
      setLoading(false)
      return
    }

    // 初始檢查 session
    const initialCheck = async () => {
      const { data } = await supabase.auth.getSession()
      if (!mounted) return

      const email = data.session?.user.email ?? null
      setAuthedEmail(email)
      setUserId(data.session?.user.id ?? null)

      if (data.session) {
        // 如果已經加載過，不重新加載（依賴 Real-time 更新）
        if (hasLoadedRef.current) {
          setLoading(false)
          ensureProfile().catch(() => {
            // 靜默處理錯誤，避免影響用戶體驗
          })
          return
        }

        // 首次加載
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

    initialCheck()

    let isInitialAuthEvent = true
    const { data: authSub } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return

      if (isLoading) return

      if (isInitialAuthEvent) {
        isInitialAuthEvent = false
        if (session) {
          setAuthedEmail(session.user.email ?? null)
          setUserId(session.user.id)
        }
        return
      }

      const email = session?.user.email ?? null
      setAuthedEmail(email)
      setUserId(session?.user.id ?? null)

      if (session) {
        if (event === 'SIGNED_IN') {
          if (hasLoadedRef.current) {
            ensureProfile().catch(() => {
              // 靜默處理錯誤
            })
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
      } else {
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

  useEffect(() => {
    if (!supabase || !authedEmail) return

    const channel = supabase
      .channel(REAL_TIME_CHANNEL, {
        config: {
          broadcast: { self: true },
        },
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notes',
        },
        async () => {
          await loadNotes(false)
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.error('Real-time subscription error:', status)
        }
      })

    return () => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!content.trim()) return

    startTransition(async () => {
      const result = await createNote(content)
      if (result.success) {
        setContent('')
        await loadNotes(false)
      } else {
        setError(result.error || ERROR_MESSAGES.SAVE_FAILED)
      }
    })
  }

  const handleDelete = async (id: string) => {
    if (!confirm('確定要刪除這則留言嗎？')) return

    startTransition(async () => {
      const result = await deleteNote(id)
      await loadNotes(false)
      if (!result.success) {
        setError(result.error || ERROR_MESSAGES.DELETE_FAILED)
      }
    })
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing?.content.trim()) return

    startTransition(async () => {
      const result = await updateNote(editing.id, editing.content)
      if (result.success) {
        setEditing(null)
        await loadNotes(false)
      } else {
        // 編輯框留著，改好的內容不會不見
        setError(result.error || ERROR_MESSAGES.UPDATE_FAILED)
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
          <h1>💭 心情留言板</h1>
          <p className="subtitle">記錄你的心情。所有登入的人都看得到留言和你的 Email，請不要寫私密內容</p>
        </div>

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

        {error && (
          <div className="error-message">
            ⚠️ {error}
          </div>
        )}

        <div className="notes-section">
          <h2>
            留言 ({visibleNotes.length === notes.length ? notes.length : `${visibleNotes.length} / ${notes.length}`})
          </h2>
          {notes.length > 0 && (
            <div className="filters">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜尋內容或作者"
                aria-label="搜尋留言"
                className="search"
              />
              <label className="only-mine">
                <input
                  type="checkbox"
                  checked={onlyMine}
                  onChange={(e) => setOnlyMine(e.target.checked)}
                />
                只看我的
              </label>
            </div>
          )}
          {loading ? (
            <div className="loading">載入中...</div>
          ) : notes.length === 0 ? (
            <div className="empty-state">
              <p>還沒有留言，寫下第一則心情吧！</p>
            </div>
          ) : visibleNotes.length === 0 ? (
            <div className="empty-state">
              <p>沒有符合條件的留言</p>
            </div>
          ) : (
            <div className="notes-list">
              {visibleNotes.map((note) => (
                <div key={note.id} className="note-card">
                  {editing?.id === note.id ? (
                    <form onSubmit={handleUpdate} className="edit-form">
                      <textarea
                        value={editing.content}
                        onChange={(e) => setEditing({ id: note.id, content: e.target.value })}
                        onKeyDown={(e) => { if (e.key === 'Escape' && !e.nativeEvent.isComposing) setEditing(null) }}
                        aria-label="修改留言"
                        className="textarea"
                        rows={3}
                        autoFocus
                        disabled={isPending}
                      />
                      <div className="note-actions">
                        <button
                          type="submit"
                          disabled={isPending || !editing.content.trim()}
                          className="edit-button"
                        >
                          {isPending ? '儲存中...' : '儲存修改'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(null)}
                          disabled={isPending}
                          className="edit-button"
                        >
                          取消
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="note-content">{note.content}</div>
                  )}
                  <div className="note-footer">
                    <div className="note-meta">
                      {note.user_email && (
                        <span className="note-author">👤 {note.user_email}</span>
                      )}
                      <span className="note-date">{formatDateTime(note.created_at)}</span>
                    </div>
                    {userId && note.user_id === userId && editing?.id !== note.id && (
                      <div className="note-actions">
                        <button
                          onClick={() => setEditing({ id: note.id, content: note.content })}
                          disabled={isPending}
                          className="edit-button"
                        >
                          ✏️ 編輯
                        </button>
                        <button
                          onClick={() => handleDelete(note.id)}
                          disabled={isPending}
                          className="delete-button"
                        >
                          🗑️ 刪除
                        </button>
                      </div>
                    )}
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

        .filters {
          display: flex;
          align-items: center;
          gap: 1rem;
          margin-bottom: 1rem;
        }

        .search {
          flex: 1;
          min-width: 0;
          padding: 0.6rem 0.9rem;
          border: 2px solid #e0e0e0;
          border-radius: 8px;
          font-size: 1rem;
          font-family: inherit;
        }

        .search:focus {
          outline: none;
          border-color: #667eea;
        }

        .only-mine {
          display: flex;
          align-items: center;
          gap: 0.4rem;
          color: #333;
          white-space: nowrap;
          cursor: pointer;
        }

        .edit-form {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          margin-bottom: 0.75rem;
        }

        .note-actions {
          display: flex;
          gap: 0.5rem;
        }

        .edit-button {
          padding: 0.5rem 1rem;
          background: white;
          color: #333;
          border: 1px solid #ccc;
          border-radius: 6px;
          font-size: 0.875rem;
          cursor: pointer;
        }

        .edit-button:hover:not(:disabled) {
          border-color: #667eea;
        }

        .edit-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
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
          .container {
            padding-top: 3.5rem;
          }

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

          .note-footer .note-actions {
            width: 100%;
          }

          .note-footer .note-actions button {
            flex: 1;
          }
        }
      `}</style>
    </main>
  )
}
