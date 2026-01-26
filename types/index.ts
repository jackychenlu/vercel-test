/**
 * 公共类型定义
 */

export interface Note {
  id: string
  content: string
  created_at: string
  user_id: string | null
  user_email: string | null
}

export interface ApiResponse<T = void> {
  success: boolean
  error?: string
  data?: T
}
