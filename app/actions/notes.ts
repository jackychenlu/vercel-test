'use server'

import { createSupabaseServerClient } from '@/lib/supabase/server'

export interface Note {
  id: string
  content: string
  created_at: string
  user_id: string | null
}

/**
 * 获取当前用户的所有留言
 */
export async function getNotes(): Promise<Note[]> {
  try {
    const supabase = await createSupabaseServerClient()
    if (!supabase) return []

    const { data, error } = await supabase
      .from('notes')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('获取留言失败:', error)
      return []
    }

    return data || []
  } catch (error) {
    console.error('获取留言异常:', error)
    return []
  }
}

/**
 * 创建新留言
 */
export async function createNote(content: string): Promise<{ success: boolean; error?: string }> {
  try {
    if (!content || content.trim().length === 0) {
      return { success: false, error: '留言内容不能为空' }
    }

    const supabase = await createSupabaseServerClient()
    if (!supabase) return { success: false, error: '未配置 Supabase 环境变量' }

    const { error } = await supabase
      .from('notes')
      .insert([
        {
          content: content.trim(),
        },
      ])

    if (error) {
      console.error('创建留言失败:', error)
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch (error) {
    console.error('创建留言异常:', error)
    return { success: false, error: '创建留言时发生错误' }
  }
}

/**
 * 删除留言
 */
export async function deleteNote(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createSupabaseServerClient()
    if (!supabase) return { success: false, error: '未配置 Supabase 环境变量' }

    const { error } = await supabase
      .from('notes')
      .delete()
      .eq('id', id)

    if (error) {
      console.error('删除留言失败:', error)
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch (error) {
    console.error('删除留言异常:', error)
    return { success: false, error: '删除留言时发生错误' }
  }
}
