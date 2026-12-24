# Mood Board — 心情留言板

一個使用 **Next.js 15**（App Router）+ **Supabase** 建置的全端留言板範例專案，可部署到 **Vercel**。使用者以 Google 帳號登入後可以張貼心情留言，留言透過 Supabase Realtime 即時同步到所有已登入的用戶端。

## 功能

- Google OAuth 登入（Supabase Auth）
- 建立、修改與刪除自己的留言（Server Actions）
- 搜尋留言內容或作者，或只看自己的留言
- Supabase Realtime 即時更新留言列表
- Row Level Security（RLS）控管資料存取：所有已登入用戶都看得到全部留言與作者 Email，只能修改和刪除自己的留言
- 響應式版面，支援手機與桌面瀏覽

## 技術棧

- **框架**：Next.js 15（App Router、Server Actions）、React 19、TypeScript
- **後端 / 資料庫**：Supabase（PostgreSQL、Auth、Realtime）
- **部署**：Vercel（或任何可跑 Next.js 的平台）

## 本地啟動

前置需求：Node.js 18+、一個 Supabase 專案。

### 1. 安裝依賴

```bash
npm install
```

### 2. 設定 Supabase

1. 在 [Supabase](https://supabase.com) 建立新專案。
2. 在後台 **SQL Editor** 執行本 repo 的 [`setup.sql`](./setup.sql)，建立 `profiles` / `notes` 資料表、RLS 策略、新用戶 profile 觸發器，並啟用 Realtime。腳本可以重複執行；從舊版更新時請再執行一次，才能使用編輯功能。
3. 在 **Authentication > Providers** 啟用 Google Provider，填入你在 Google Cloud Console 建立的 OAuth Client ID / Secret；Google 端的「已授權的重新導向 URI」需加入 `https://<your-project-ref>.supabase.co/auth/v1/callback`。
4. 在 **Authentication > URL Configuration** 設定：
   - Site URL：`http://localhost:3000`（本地）或你的正式站網址
   - Redirect URLs：加入 `http://localhost:3000/auth/callback`（及正式站的 `/auth/callback`）

### 3. 設定環境變數

複製範例檔並填入你自己的值（範例檔內只有 placeholder）：

```bash
cp env.example .env.local
```

| 變數 | 說明 | 範例（placeholder） |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 專案 URL（Settings > API） | `https://<your-project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/public key（Settings > API） | `<your-anon-key>` |
| `NEXT_PUBLIC_SITE_URL` | 站點網址，用於登入回跳 | `http://localhost:3000` |

`.env.local` 已被 `.gitignore` 排除，請勿把真實金鑰提交到 Git。

### 4. 啟動開發伺服器

```bash
npm run dev
```

開啟 <http://localhost:3000>，以 Google 登入後即可張貼留言。

## 部署

以 Vercel 為例：

1. 將 repo 匯入 [Vercel](https://vercel.com)（Add New Project）。
2. 在專案的 **Environment Variables** 設定上表三個變數，其中 `NEXT_PUBLIC_SITE_URL` 改為正式站網址（例如 `https://<your-project>.vercel.app`）。
3. Deploy 後，回到 Supabase **Authentication > URL Configuration**，把正式站網址加入 Site URL / Redirect URLs（含 `/auth/callback`）。

## 專案結構

```
.
├── app/
│   ├── actions/notes.ts      # Server Actions（留言 CRUD）
│   ├── auth/callback/        # OAuth 回跳處理
│   ├── login/                # 登入頁
│   ├── layout.tsx
│   └── page.tsx              # 主頁（留言板 UI）
├── lib/
│   ├── supabase/             # Supabase client（browser / server）
│   ├── constants.ts
│   └── utils.ts
├── types/                    # 共用型別
├── middleware.ts             # Supabase session refresh
├── setup.sql                 # 資料庫初始化腳本
├── env.example               # 環境變數範例（placeholder）
└── package.json
```

## 授權

[MIT](./LICENSE)

## English summary

Mood Board is a full-stack message board built with Next.js 15 (App Router)
and Supabase. Users sign in with Google, post mood notes via Server Actions,
and see updates in realtime; Row Level Security restricts deletes to the
note owner. Deployable to Vercel. MIT licensed.
