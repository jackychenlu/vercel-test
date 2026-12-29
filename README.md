<div align="center">

<h1>Mood Board 心情留言板 💭</h1>

<p align="center">
  <img src="https://img.shields.io/badge/next.js-15-000000?style=for-the-badge" alt="next.js: 15">
  <img src="https://img.shields.io/badge/react-19-087ea4?style=for-the-badge" alt="react: 19">
  <img src="https://img.shields.io/badge/supabase-Auth%20%C2%B7%20Realtime%20%C2%B7%20RLS-3ecf8e?style=for-the-badge" alt="supabase: Auth · Realtime · RLS">
  <img src="https://img.shields.io/badge/%E9%83%A8%E7%BD%B2-Vercel-000000?style=for-the-badge" alt="部署: Vercel">
  <img src="https://img.shields.io/badge/%E6%8E%88%E6%AC%8A-MIT-30363d?style=for-the-badge" alt="授權: MIT">
</p>

用 Google 帳號登入、寫下心情，<b>所有登入的人馬上看得到</b>。<br>
Next.js + Supabase 的全端範例，可以部署到 Vercel。

<br>

![留言板：上方寫留言，下方會列出所有人的留言](docs/images/board.jpg)

<i>這是還沒有留言時的樣子。登入後，右上角會多出你的 Email 和登出按鈕。</i>

</div>

> [!IMPORTANT]
> 所有已登入的人都看得到全部留言**和作者的 Email**，請不要寫私密內容。

## 功能特色 🎯

- [x] **Google 登入**（Supabase Auth）
- [x] **建立、修改與刪除自己的留言**（Server Actions）
- [x] **搜尋**留言內容或作者，或只看自己的留言
- [x] **即時更新**：別人一留言，畫面就會出現（Supabase Realtime）
- [x] **資料庫控管權限**：只能修改和刪除自己的留言（Row Level Security）
- [x] **手機與電腦**都能看

## 登入畫面 📺

![登入頁：使用 Google 登入](docs/images/login.jpg)

## 環境需求 📦

| 需要 | 用途 |
| :-- | :-- |
| Node.js 20.9 以上 | 執行網站 |
| [Supabase](https://supabase.com) 專案 | 登入、資料庫和即時更新 |
| Google Cloud 的 OAuth Client | Google 登入 |
| [Vercel](https://vercel.com) 或其他可跑 Next.js 的平台 | 只有要上線時才需要 |

## 運作方式 🧭

```mermaid
sequenceDiagram
    participant U as 你的瀏覽器
    participant N as Next.js<br>Server Actions
    participant S as Supabase
    participant O as 其他人的瀏覽器
    U->>S: 用 Google 登入
    S-->>N: 回到 /auth/callback，建立登入狀態
    U->>N: 送出留言
    N->>S: 寫進 notes 資料表
    S->>S: RLS 檢查是不是本人
    S-->>U: Realtime 更新
    S-->>O: Realtime 更新
```

## 快速開始 🚀

### 1. 下載並安裝

```bash
git clone https://github.com/jackychenlu/vercel-test.git
cd vercel-test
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

開啟 <http://localhost:3000>，以 Google 登入後即可張貼留言。網站只綁在 `127.0.0.1`。

## 部署 ☁️

以 Vercel 為例：

1. 將 repo 匯入 [Vercel](https://vercel.com)（Add New Project）。
2. 在專案的 **Environment Variables** 設定上表三個變數，其中 `NEXT_PUBLIC_SITE_URL` 改為正式站網址（例如 `https://<your-project>.vercel.app`）。
3. Deploy 後，回到 Supabase **Authentication > URL Configuration**，把正式站網址加入 Site URL / Redirect URLs（含 `/auth/callback`）。

## 專案結構 📁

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
│   ├── notes.ts              # 留言篩選（關鍵字、只看我的）
│   └── utils.ts
├── types/                    # 共用型別
├── middleware.ts             # Supabase session refresh
├── setup.sql                 # 資料庫初始化腳本
├── env.example               # 環境變數範例（placeholder）
└── package.json
```

## 常見問題 🤔

### ❓ 登入後跳回錯的網址，或出現 redirect 錯誤

三個地方要一致：`NEXT_PUBLIC_SITE_URL`、Supabase 的 Site URL／Redirect URLs，以及 Google 端的「已授權的重新導向 URI」。

### ❓ 登入成功，但留言存不進去

多半是還沒在 Supabase 執行 [`setup.sql`](./setup.sql)。它可以重複執行，不會弄壞資料。

### ❓ 別人的新留言要重新整理才看得到

`setup.sql` 會啟用 Realtime，請確認有執行到最後。

## 授權 📝

[MIT](./LICENSE)

## English summary

Mood Board is a full-stack message board built with Next.js 15 (App Router)
and Supabase. Users sign in with Google, post mood notes via Server Actions,
and see updates in realtime; Row Level Security restricts edits and
deletes to the note owner. Deployable to Vercel. MIT licensed.
