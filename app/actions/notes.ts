'use server'

import { createSupabaseServerClient } from '@/lib/supabase/server'

export interface Note {
  id: string
  content: string
  created_at: string
  user_id: string | null
  user_email: string | null
}

/**
 * 取得目前使用者的所有留言
 */
export async function getNotes(): Promise<Note[]> {
  try {
    const supabase = await createSupabaseServerClient()
    if (!supabase) return []

    // 獲取當前用戶信息
    const { data: { user } } = await supabase.auth.getUser()
    const currentUserEmail = user?.email ?? null

    const { data, error } = await supabase
      .from('notes')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('取得留言失敗:', error)
      return []
    }

    // 為每條留言添加用戶郵箱（如果 user_id 匹配當前用戶，使用當前用戶郵箱）
    return (data || []).map((note) => ({
      ...note,
      user_email: note.user_id === user?.id ? currentUserEmail : null,
    }))
  } catch (error) {
    console.error('取得留言例外:', error)
    return []
  }
}

/**
 * 建立新留言
 */
export async function createNote(content: string): Promise<{ success: boolean; error?: string }> {
  try {
    if (!content || content.trim().length === 0) {
      return { success: false, error: '留言內容不能為空' }
    }

    const supabase = await createSupabaseServerClient()
    if (!supabase) return { success: false, error: '尚未設定 Supabase 環境變數' }

    // 獲取當前用戶信息
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, error: '請先登入' }
    }

    const { error } = await supabase
      .from('notes')
      .insert([
        {
          content: content.trim(),
          user_id: user.id,
        },
      ])

    if (error) {
      console.error('建立留言失敗:', error)
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch (error) {
    console.error('建立留言例外:', error)
    return { success: false, error: '建立留言時發生錯誤' }
  }
}

/**
 * 刪除留言
 */
export async function deleteNote(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createSupabaseServerClient()
    if (!supabase) return { success: false, error: '尚未設定 Supabase 環境變數' }

    const { error } = await supabase
      .from('notes')
      .delete()
      .eq('id', id)

    if (error) {
      console.error('刪除留言失敗:', error)
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch (error) {
    console.error('刪除留言例外:', error)
    return { success: false, error: '刪除留言時發生錯誤' }
  }
}
