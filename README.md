# 💭 个人私密心情留言板

一个使用 **Next.js 15** + **Supabase** + **Vercel** 构建的全栈留言板应用。

## 🚀 功能特点

- ✅ 使用 Next.js 15 App Router 和 Server Actions
- ✅ Supabase 作为数据库存储留言
- ✅ 响应式设计，支持手机和电脑访问
- ✅ 实时显示留言列表
- ✅ 支持创建和删除留言

## 📋 前置要求

1. **Node.js** 18+ 已安装
2. **Supabase** 账号（免费）
3. **Vercel** 账号（免费，用于部署）

## 🛠️ 本地开发设置

### 1. 安装依赖

```bash
npm install
```

### 2. 配置 Supabase

#### 2.1 创建 Supabase 项目

1. 访问 [Supabase](https://supabase.com) 并注册/登录
2. 创建新项目
3. 等待项目初始化完成（约 2 分钟）

#### 2.2 创建数据表

在 Supabase 后台的 **SQL Editor** 中执行以下 SQL：

```sql
create table notes (
  id uuid default gen_random_uuid() primary key,
  content text not null,
  created_at timestamptz default now(),
  user_id uuid default auth.uid() -- 關聯使用者 ID
);
```

#### 2.3 获取 API 密钥

1. 在 Supabase 后台，进入 **Settings** > **API**
2. 复制以下两个值：
   - **Project URL** (例如：`https://xxxxx.supabase.co`)
   - **anon/public key** (一长串字符串)

### 3. 配置环境变量

在项目根目录创建 `.env.local` 文件：

```env
NEXT_PUBLIC_SUPABASE_URL=你的Supabase项目URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=你的Supabase匿名密钥
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

**重要**：请将上面的值替换为你从 Supabase 获取的实际值。

### 4. 启动开发服务器

```bash
npm run dev
```

打开浏览器访问 [http://localhost:3000](http://localhost:3000)

## 🧪 验证流程

### 本地验证

1. ✅ 先用 Email 收到登入连结完成登入
2. ✅ 在输入框中输入一段文字
3. ✅ 点击「保存留言」按钮
4. ✅ 检查留言是否出现在列表中
5. ✅ 刷新页面，确认数据持久化
6. ✅ 在 Supabase 后台的 **Table Editor** 中查看 `notes` 表，确认数据已写入（user_id 会是你的 uid）

### 部署到 Vercel

#### 1. 准备代码

```bash
# 确保代码已提交到 Git
git init
git add .
git commit -m "Initial commit"
```

#### 2. 推送到 GitHub

1. 在 GitHub 创建新仓库
2. 将代码推送到 GitHub：

```bash
git remote add origin 你的GitHub仓库地址
git push -u origin main
```

#### 3. 部署到 Vercel

1. 访问 [Vercel](https://vercel.com) 并登录（可使用 GitHub 账号）
2. 点击 **Add New Project**
3. 导入你的 GitHub 仓库
4. **关键步骤**：在 **Environment Variables** 部分添加：
   - `NEXT_PUBLIC_SUPABASE_URL` = 你的 Supabase URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = 你的 Supabase Anon Key
5. 点击 **Deploy**

#### 4. 最终验证

1. ✅ 打开 Vercel 提供的 `.vercel.app` 网址
2. ✅ 在电脑上输入一条留言
3. ✅ 用手机打开同一个网址，输入另一条留言
4. ✅ 在电脑上刷新页面，确认两条留言都能看到
5. ✅ 这证明你的后端逻辑和云端数据库已完美接轨！

## 📁 项目结构

```
.
├── app/
│   ├── actions/
│   │   └── notes.ts          # Server Actions（后端逻辑）
│   ├── globals.css            # 全局样式
│   ├── layout.tsx             # 根布局
│   └── page.tsx               # 主页面（前端 UI）
├── lib/
│   └── supabase.ts            # Supabase 客户端配置
├── .env.local                 # 环境变量（本地，不提交到 Git）
├── .gitignore
├── next.config.js
├── package.json
├── tsconfig.json
└── README.md
```

## 🔒 安全说明

### 1) 启用 RLS（强烈建议）

在 Supabase 的 SQL Editor 执行：

```sql
alter table public.notes enable row level security;

create policy "notes_select_own"
on public.notes
for select
to authenticated
using (user_id = auth.uid());

create policy "notes_insert_own"
on public.notes
for insert
to authenticated
with check (user_id = auth.uid());

create policy "notes_delete_own"
on public.notes
for delete
to authenticated
using (user_id = auth.uid());
```

### 2) Auth 設定提醒

- 在 Supabase 後台 **Authentication > URL Configuration**：
  - **Site URL**：請填你「主要使用的網址」（上線後建議填 Vercel 網址）
  - **Redirect URLs**：請把 **本機** 與 **Vercel** 都加進去，例如：
    - `http://localhost:3000`
    - `https://你的專案.vercel.app`
- 若你發現驗證信一直導回 local，幾乎都是 **Site URL / Redirect URLs** 沒改到上線網址造成的（也可搭配 `.env.local` 的 `NEXT_PUBLIC_SITE_URL` 控制回跳）。

這樣就能保證：**每個使用者只能看到/新增/刪除自己的 notes**。

## 🎯 下一步扩展

- [ ] 添加用户认证（Google OAuth）
- [ ] 启用 Row Level Security (RLS)
- [ ] 添加编辑留言功能
- [ ] 添加留言分类/标签
- [ ] 添加搜索功能
- [ ] 添加暗色模式

## 📝 技术栈

- **前端框架**: Next.js 15 (App Router)
- **UI**: React 19
- **后端**: Next.js Server Actions
- **数据库**: Supabase (PostgreSQL)
- **部署**: Vercel
- **语言**: TypeScript

## 📄 许可证

MIT

---

**享受编码的乐趣！** 🎉

## 🔗 參考

- [iThome 教學文章](https://ithelp.ithome.com.tw/m/articles/10394079)
