import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '个人私密心情留言板',
  description: '记录你的心情，只属于你的私密空间',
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
