/**
 * 常量定义
 */

export const ERROR_MESSAGES = {
  SUPABASE_NOT_CONFIGURED: '尚未設定 Supabase 環境變數：請建立 `.env.local` 並填入 URL / Anon Key',
  NETWORK_ERROR: '載入留言失敗，請檢查網路連線與 Supabase 設定',
  SAVE_FAILED: '儲存失敗',
  DELETE_FAILED: '刪除失敗',
  UPDATE_FAILED: '修改失敗',
  NOT_DELETED: '沒有刪除：這則留言已經不在，或不是你的留言',
  NOT_UPDATED: '沒有修改：這則留言已經不在，或資料庫還沒開放編輯（請重新執行 setup.sql）',
  LOGOUT_FAILED: '登出失敗',
  GOOGLE_SIGNIN_FAILED: 'Google 登入失敗',
  EMPTY_CONTENT: '留言內容不能為空',
  NOT_LOGGED_IN: '請先登入',
} as const

export const REAL_TIME_CHANNEL = 'notes-changes'
