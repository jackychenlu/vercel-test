import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '心情留言板',
  description: '記錄你的心情，和其他登入的人分享',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-TW">
      <body>{children}</body>
    </html>
  )
}
