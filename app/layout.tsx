import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '個人私密心情留言板',
  description: '記錄你的心情，只屬於你的私密空間',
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
