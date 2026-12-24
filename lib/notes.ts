import type { Note } from '@/types'

/** 依關鍵字（內容或作者，空白分隔的字都要符合）與「只看我的」篩選留言 */
export function filterNotes(notes: Note[], query: string, ownerId: string | null): Note[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return notes.filter((note) => {
    if (ownerId && note.user_id !== ownerId) return false
    const text = `${note.content} ${note.user_email ?? ''}`.toLowerCase()
    return words.every((word) => text.includes(word))
  })
}
