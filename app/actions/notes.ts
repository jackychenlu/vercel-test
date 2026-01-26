'use server'

import { createSupabaseServerClient } from '@/lib/supabase/server'
import { ERROR_MESSAGES } from '@/lib/constants'
import type { Note } from '@/types'

/**
 * 取得目前使用者的所有留言
 */
export async function getNotes(): Promise<Note[]> {
  try {
    const supabase = await createSupabaseServerClient()
    if (!supabase) return []

    // 使用 JOIN 查詢 notes 和 profiles 表，獲取用戶郵箱
    // notes.user_id 關聯 profiles.id (即 auth.users.id)
    // 使用 Supabase PostgREST 語法：通過外鍵關係自動 JOIN
    const { data, error } = await supabase
      .from('notes')
      .select(`
        id,
        content,
        created_at,
        user_id,
        profiles!notes_user_id_fkey (
          email
        )
      `)
      .order('created_at', { ascending: false })

    if (error) {
      // 如果外鍵關係查詢失敗，嘗試手動 JOIN
      console.warn('外鍵 JOIN 查詢失敗，嘗試手動查詢:', error.message)

      const { data: notesData, error: notesError } = await supabase
        .from('notes')
        .select('*')
        .order('created_at', { ascending: false })

      if (notesError) {
        console.error('取得留言失敗:', notesError)
        return []
      }

      if (!notesData || notesData.length === 0) return []

      // 收集所有唯一的 user_id
      const userIds = [...new Set(notesData.map((note) => note.user_id).filter(Boolean))] as string[]

      // 批量查詢 profiles 獲取用戶郵箱
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, email')
        .in('id', userIds)

      // 創建 user_id 到 email 的映射
      const emailMap = new Map<string, string | null>()
      if (profilesData) {
        profilesData.forEach((profile: any) => {
          emailMap.set(profile.id, profile.email)
        })
      }

      // 為每條留言添加用戶郵箱
      return notesData.map((note) => ({
        ...note,
        user_email: note.user_id ? emailMap.get(note.user_id) || null : null,
      }))
    }

    // 處理查詢結果，將 profiles 的 email 映射到 user_email
    return (data || []).map((note: any): Note => ({
      id: note.id,
      content: note.content,
      created_at: note.created_at,
      user_id: note.user_id,
      user_email: Array.isArray(note.profiles) && note.profiles.length > 0
        ? note.profiles[0].email
        : (note.profiles?.email || null),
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
      return { success: false, error: ERROR_MESSAGES.EMPTY_CONTENT }
    }

    const supabase = await createSupabaseServerClient()
    if (!supabase) return { success: false, error: '尚未設定 Supabase 環境變數' }

    // 獲取當前用戶信息
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, error: ERROR_MESSAGES.NOT_LOGGED_IN }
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
    return { success: false, error: ERROR_MESSAGES.SAVE_FAILED }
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
    return { success: false, error: ERROR_MESSAGES.DELETE_FAILED }
  }
}

/**
 * 確保用戶 profile 存在（如果不存在則創建）
 */
export async function ensureProfile(): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createSupabaseServerClient()
    if (!supabase) return { success: false, error: '尚未設定 Supabase 環境變數' }

    // 獲取當前用戶信息
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, error: ERROR_MESSAGES.NOT_LOGGED_IN }
    }

    // 檢查 profile 是否存在
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .single()

    // 如果不存在，則創建（標記為手動創建）
    if (!existingProfile) {
      const { error } = await supabase
        .from('profiles')
        .insert([
          {
            id: user.id,
            email: user.email || null,
            created_by: 'manual', // 標記為手動創建，以區分 trigger 創建的
          },
        ])

      if (error) {
        console.error('創建 profile 失敗:', error)
        return { success: false, error: error.message }
      }
    }

    return { success: true }
  } catch (error) {
    console.error('確保 profile 例外:', error)
    return { success: false, error: '創建用戶資料時發生錯誤' }
  }
}
