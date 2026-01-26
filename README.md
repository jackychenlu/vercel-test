# 💭 個人私密心情留言板

一個使用 **Next.js 15** + **Supabase** + **Vercel** 建置的全端留言板應用。

## 🚀 功能特點

- ✅ 使用 Next.js 15 App Router 和 Server Actions
- ✅ Supabase 作為資料庫儲存留言
- ✅ **Real-time 即時更新**：使用 Supabase Real-time 實現留言的即時同步
- ✅ 響應式設計，支援手機與電腦瀏覽
- ✅ 支援建立與刪除留言

## 📋 前置要求

1. **Node.js** 18+ 已安裝
2. **Supabase** 帳號（免費）
3. **Vercel** 帳號（免費，用於部署）

## 🛠️ 本機開發設定

### 1. 安裝依賴

```bash
npm install
```

### 2. 設定 Supabase

#### 2.1 建立 Supabase 專案

1. 造訪 [Supabase](https://supabase.com) 並註冊／登入
2. 建立新專案
3. 等待專案初始化完成（約 2 分鐘）

#### 2.2 建立資料表

在 Supabase 後台的 **SQL Editor** 執行以下 SQL：

```sql
-- 1. 創建 profiles 表（存儲用戶信息）
create table public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  email text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2. 啟用 profiles 表的 RLS
alter table public.profiles enable row level security;

-- 3. 創建 profiles 表的 RLS 策略：所有已登入用戶可以查看所有 profile（用於顯示留言作者）
create policy "Users can view all profiles"
  on public.profiles for select
  to authenticated
  using (true);

-- 4. 創建 profiles 表的 RLS 策略：用戶可以更新自己的 profile
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- 5. 創建 profiles 表的 RLS 策略：允許插入（觸發器使用 security definer，會繞過 RLS）
-- 注意：觸發器函數使用 security definer，所以不需要特殊的插入策略
-- 但為了安全，我們仍然限制只能插入自己的 profile
create policy "Enable insert for authenticated users"
  on public.profiles for insert
  with check (auth.uid() = id);

-- 6. 創建 notes 表
create table public.notes (
  id uuid default gen_random_uuid() primary key,
  content text not null,
  created_at timestamptz default now(),
  user_id uuid references auth.users(id) on delete cascade not null
);

-- 7. 啟用 notes 表的 RLS
alter table public.notes enable row level security;

-- 8. 創建 notes 表的 RLS 策略：所有已登入用戶可以查看所有留言（公開留言板）
create policy "Users can view all notes"
  on public.notes for select
  to authenticated
  using (true);

-- 9. 創建 notes 表的 RLS 策略：用戶只能創建自己的留言
create policy "Users can create own notes"
  on public.notes for insert
  with check (auth.uid() = user_id);

-- 10. 創建 notes 表的 RLS 策略：用戶只能刪除自己的留言
create policy "Users can delete own notes"
  on public.notes for delete
  using (auth.uid() = user_id);
```

#### 2.2.1 創建觸發器（自動創建用戶 profile）

當用戶通過第三方登入（如 Google）註冊時，自動創建對應的 profile：

```sql
-- 創建函數：當新用戶註冊時自動創建 profile
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update
  set email = excluded.email;
  return new;
end;
$$ language plpgsql security definer;

-- 創建觸發器：監聽 auth.users 表的插入事件
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
```

**重要說明**：
- `profiles.id` 關聯 `auth.users(id)`，作為主鍵
- `notes.user_id` 關聯 `auth.users(id)`
- 通過 `notes.user_id = profiles.id` 可以 JOIN 獲取 `profiles.email`
- 觸發器會在用戶註冊時自動創建對應的 profile

#### 2.2.2 啟用 Real-time 功能（即時更新）

為了實現留言的即時更新功能，需要啟用 Supabase Real-time。**setup.sql 腳本已包含此配置**，執行腳本後會自動啟用。

**SQL 配置**（已包含在 setup.sql 中）：
```sql
-- 將 notes 表添加到 supabase_realtime publication
alter publication supabase_realtime add table public.notes;
```

**或者通過後台啟用**（可選，如果 SQL 已執行則不需要）：
1. 在 Supabase 後台，進入 **Database** > **Replication**
2. 找到 `public.notes` 表
3. 開啟該表的 **Replication** 開關（啟用後會顯示為綠色）

**說明**：
- Real-time 功能會自動監聽 `notes` 表的變化（INSERT、UPDATE、DELETE）
- 當有任何變化時，所有連接的客戶端都會自動收到更新
- 無需手動刷新頁面或輪詢數據

#### 2.3 取得 API 金鑰

1. 在 Supabase 後台，進入 **Settings** > **API**
2. 複製以下兩個值：
   - **Project URL** (例如：`https://xxxxx.supabase.co`)
   - **anon/public key** (一長串字串)

### 3. 設定環境變數

在專案根目錄建立 `.env.local` 檔案：

```env
NEXT_PUBLIC_SUPABASE_URL=你的 Supabase 專案 URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=你的 Supabase Anon Key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

**重要**：請把上面的值替換成你在 Supabase 取得的實際值。

### 4. 啟動開發伺服器

```bash
npm run dev
```

開啟瀏覽器造訪 [http://localhost:3000](http://localhost:3000)

## 🧪 驗證流程

### 本機驗證

1. ✅ 點擊「🔵 使用 Google 登入」按鈕
2. ✅ 完成 Google 授權後，應該會看到「已登入：[你的 email]」
3. ✅ 在輸入框中輸入一段文字
4. ✅ 點擊「儲存留言」按鈕
5. ✅ 檢查留言是否出現在清單中
6. ✅ 重新整理頁面，確認資料持久化
7. ✅ 在 Supabase 後台的 **Table Editor** 查看 `notes` 表，確認資料已寫入（user_id 會是你的 uid）

### 部署到 Vercel

#### 1. 准备代码

```bash
# 確保程式碼已提交到 Git
git init
git add .
git commit -m "Initial commit"
```

#### 2. 推送到 GitHub

1. 在 GitHub 建立新倉庫
2. 將程式碼推送到 GitHub：

```bash
git remote add origin 你的 GitHub 倉庫位址
git push -u origin main
```

#### 3. 部署到 Vercel

1. 造訪 [Vercel](https://vercel.com) 並登入（可使用 GitHub 帳號）
2. 點擊 **Add New Project**
3. 匯入你的 GitHub 倉庫
4. **关键步骤**：在 **Environment Variables** 部分添加：
   - `NEXT_PUBLIC_SUPABASE_URL` = 你的 Supabase URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = 你的 Supabase Anon Key
5. 點擊 **Deploy**

#### 4. 最終驗證

1. ✅ 打开 Vercel 提供的 `.vercel.app` 网址
2. ✅ 在電腦上輸入一則留言
3. ✅ 用手機打開同一個網址，輸入另一則留言
4. ✅ 在電腦上重新整理頁面，確認兩則留言都能看到
5. ✅ 這證明你的後端邏輯與雲端資料庫已完美接軌！

## 📁 專案結構

```
.
├── app/
│   ├── actions/
│   │   └── notes.ts          # Server Actions（後端邏輯）
│   ├── globals.css            # 全局样式
│   ├── layout.tsx             # 根布局
│   └── page.tsx               # 主页面（前端 UI）
├── lib/
│   └── supabase.ts            # Supabase 用戶端設定
├── .env.local                 # 環境變數（本機，不提交到 Git）
├── .gitignore
├── next.config.js
├── package.json
├── tsconfig.json
└── README.md
```

## 🔒 安全說明

### 1) RLS 策略說明

**注意**：本專案的 RLS 策略已在上面的「2.2 建立資料表」中設定完成。

**當前設定**：
- ✅ **查看留言**：所有已登入用戶可以查看所有留言（公開留言板）
- ✅ **創建留言**：用戶只能創建自己的留言
- ✅ **刪除留言**：用戶只能刪除自己的留言
- ✅ **查看 Profile**：所有已登入用戶可以查看所有 profile（用於顯示留言作者）

**如果您想要改為私密留言板（只顯示自己的留言）**，可以修改策略：

```sql
-- 修改為只查看自己的留言
drop policy if exists "Users can view all notes" on public.notes;
create policy "Users can view own notes"
  on public.notes for select
  to authenticated
  using (auth.uid() = user_id);
```

### 2) Auth 設定提醒（**重要：避免 `requested path is invalid` 錯誤**）

在 Supabase 後台 **Authentication > URL Configuration**：

#### Site URL（主要網址）
- **本機開發**：`http://localhost:3000`
- **上線後（Vercel）**：`https://你的專案.vercel.app`（**只填根目錄，不要加 `/auth/callback`**）

#### Redirect URLs（允許的回跳網址清單）
**必須明確加入 `/auth/callback` 路徑**，否則會出現 `{"error":"requested path is invalid"}`：

- `http://localhost:3000/auth/callback`
- `https://你的專案.vercel.app/auth/callback`

**注意**：
- 如果你只填根目錄（例如 `https://xxx.vercel.app`），Supabase 會優先使用 Site URL，導致驗證信回跳到根目錄而不是 `/auth/callback`
- 程式碼中的 `redirectTo` 會自動指向 `/auth/callback`，但前提是 **Redirect URLs 必須包含該路徑**
- 建議在 Vercel 環境變數設定 `NEXT_PUBLIC_SITE_URL=https://你的專案.vercel.app`，確保回跳網址正確

### 3) Google OAuth 設定（**必須完成：本專案只支援 Google 登入**）

本專案**只支援 Google OAuth 登入**，設定步驟：

#### 3.1 在 Google Cloud Console 建立 OAuth 憑證

1. 前往 [Google Cloud Console](https://console.cloud.google.com/)
2. 建立新專案或選擇現有專案
3. 啟用 **Google+ API**（或 **Google Identity Services**）
4. 進入 **憑證** → **建立憑證** → **OAuth 2.0 用戶端 ID**
5. 應用程式類型選擇 **網頁應用程式**
6. **已授權的重新導向 URI** 加入：
   - `https://你的 Supabase 專案 ID.supabase.co/auth/v1/callback`
   - 例如：`https://tkrsenqqptcbijjfiiah.supabase.co/auth/v1/callback`
7. 複製 **用戶端 ID** 和 **用戶端密鑰**

#### 3.2 在 Supabase 設定 Google Provider（**重要：必須完成此步驟**）

**⚠️ 如果看到錯誤 `"Unsupported provider: provider is not enabled"`，表示 Google Provider 還沒啟用！**

1. 進入 Supabase 後台 → **Authentication > Providers**
2. 在 Provider 清單中找到 **Google**（應該會看到一個開關或「Enable」按鈕）
3. **點擊啟用 Google Provider**（開關切換到 ON，或點擊「Enable」）
4. 填入以下資訊：
   - **Client ID (for OAuth)**：從 Google Cloud Console 複製的用戶端 ID
   - **Client Secret (for OAuth)**：從 Google Cloud Console 複製的用戶端密鑰
5. **點擊「Save」或「儲存」按鈕**
6. 確認 Google Provider 的狀態顯示為「Enabled」或「已啟用」

**檢查清單**：
- [ ] Google Cloud Console 已建立 OAuth 憑證
- [ ] 已將 Supabase callback URL 加入 Google 的「已授權的重新導向 URI」
- [ ] Supabase 後台的 Google Provider 已啟用（開關是 ON）
- [ ] Client ID 和 Client Secret 已正確填入並儲存

完成後，使用者就可以點擊「🔵 使用 Google 登入」按鈕，一鍵完成登入！

**注意**：
- 如果 Google OAuth 設定失敗，會出現 `"Unsupported provider: provider is not enabled"` 錯誤
- 請確認 Google Provider 在 Supabase 後台已啟用（開關是 ON）
- 確認 Google Cloud Console 的「已授權的重新導向 URI」是否正確

這樣就能保證：**每個使用者只能看到/新增/刪除自己的 notes**。

## 🎯 下一步擴充

- [ ] 加入使用者驗證（Google OAuth）
- [ ] 启用 Row Level Security (RLS)
- [ ] 加入編輯留言功能
- [ ] 添加留言分类/标签
- [ ] 加入搜尋功能
- [ ] 添加暗色模式

## 📝 技術棧

- **前端框架**：Next.js 15 (App Router)
- **UI**: React 19
- **後端**：Next.js Server Actions
- **資料庫**：Supabase (PostgreSQL)
- **部署**：Vercel
- **語言**：TypeScript

## 📄 许可证

MIT

---

**享受编码的乐趣！** 🎉

## 🔗 參考

- [iThome 教學文章](https://ithelp.ithome.com.tw/m/articles/10394079)
