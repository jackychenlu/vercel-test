'use server'

import { createSupabaseServerClient } from '@/lib/supabase/server'
import { ERROR_MESSAGES } from '@/lib/constants'
import type { Note } from '@/types'

export async function getNotes(): Promise<Note[]> {
  try {
    const supabase = await createSupabaseServerClient()
    if (!supabase) return []

    // 手動 JOIN：先查詢 notes，再批量查詢 profiles
    const { data: notesData, error: notesError } = await supabase
      .from('notes')
      .select('*')
      .order('created_at', { ascending: false })

    if (notesError) {
      return []
    }

    if (!notesData || notesData.length === 0) return []

    // 2. 收集所有唯一的 user_id
    const userIds = [...new Set(notesData.map((note) => note.user_id).filter(Boolean))] as string[]

    if (userIds.length === 0) {
      // 如果沒有有效的 user_id，直接返回 notes（沒有 user_email）
      return notesData.map((note): Note => ({
        id: note.id,
        content: note.content,
        created_at: note.created_at,
        user_id: note.user_id,
        user_email: null,
      }))
    }

    // 3. 批量查詢 profiles 獲取用戶郵箱
    const { data: profilesData } = await supabase
      .from('profiles')
      .select('id, email')
      .in('id', userIds)

    // 4. 創建 user_id 到 email 的映射
    const emailMap = new Map<string, string | null>()
    if (profilesData) {
      profilesData.forEach((profile: any) => {
        emailMap.set(profile.id, profile.email)
      })
    }

    // 5. 為每條留言添加用戶郵箱
    return notesData.map((note): Note => ({
      id: note.id,
      content: note.content,
      created_at: note.created_at,
      user_id: note.user_id,
      user_email: note.user_id ? emailMap.get(note.user_id) || null : null,
    }))
  } catch {
    return []
  }
}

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
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch {
    return { success: false, error: ERROR_MESSAGES.SAVE_FAILED }
  }
}

export async function deleteNote(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createSupabaseServerClient()
    if (!supabase) return { success: false, error: ERROR_MESSAGES.SUPABASE_NOT_CONFIGURED }

    const { error } = await supabase
      .from('notes')
      .delete()
      .eq('id', id)

    if (error) {
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch {
    return { success: false, error: ERROR_MESSAGES.DELETE_FAILED }
  }
}

export async function ensureProfile(): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createSupabaseServerClient()
    if (!supabase) return { success: false, error: ERROR_MESSAGES.SUPABASE_NOT_CONFIGURED }

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, error: ERROR_MESSAGES.NOT_LOGGED_IN }
    }

    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .single()

    if (!existingProfile) {
      const { error } = await supabase
        .from('profiles')
        .insert([
          {
            id: user.id,
            email: user.email || null,
            created_by: 'manual',
          },
        ])

      if (error) {
        return { success: false, error: error.message }
      }
    }

    return { success: true }
  } catch {
    return { success: false, error: '創建用戶資料時發生錯誤' }
  }
}
