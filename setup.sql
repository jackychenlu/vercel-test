-- ============================================
-- 完整的 Supabase 資料庫設定 SQL
-- 在 Supabase 後台的 SQL Editor 執行此腳本
-- ============================================

-- ============================================
-- 1. 創建 profiles 表（存儲用戶信息）
-- ============================================
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  email text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  created_by text default 'manual' -- 'trigger' 表示由觸發器創建，'manual' 表示手動創建
);

-- ============================================
-- 1.1 為已存在的 profiles 表添加 created_by 字段（如果不存在）
-- ============================================
do $$
begin
  if not exists (
    select 1 from information_schema.columns 
    where table_schema = 'public' 
    and table_name = 'profiles' 
    and column_name = 'created_by'
  ) then
    alter table public.profiles add column created_by text default 'manual';
  end if;
end $$;

-- ============================================
-- 2. 啟用 profiles 表的 RLS
-- ============================================
alter table public.profiles enable row level security;

-- ============================================
-- 3. 創建 profiles 表的 RLS 策略
-- ============================================

-- 3.1 所有已登入用戶可以查看所有 profile（用於顯示留言作者）
drop policy if exists "Users can view all profiles" on public.profiles;
create policy "Users can view all profiles"
  on public.profiles for select
  to authenticated
  using (true);

-- 3.2 用戶可以更新自己的 profile
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- 3.3 允許插入（觸發器使用 security definer，會繞過 RLS）
drop policy if exists "Enable insert for authenticated users" on public.profiles;
create policy "Enable insert for authenticated users"
  on public.profiles for insert
  with check (auth.uid() = id);

-- ============================================
-- 4. 創建 notes 表
-- ============================================
create table if not exists public.notes (
  id uuid default gen_random_uuid() primary key,
  content text not null,
  created_at timestamptz default now(),
  user_id uuid references auth.users(id) on delete cascade not null
);

-- ============================================
-- 5. 啟用 notes 表的 RLS
-- ============================================
alter table public.notes enable row level security;

-- ============================================
-- 6. 創建 notes 表的 RLS 策略
-- ============================================

-- 6.1 所有已登入用戶可以查看所有留言（公開留言板）
drop policy if exists "Users can view all notes" on public.notes;
create policy "Users can view all notes"
  on public.notes for select
  to authenticated
  using (true);

-- 6.2 用戶只能創建自己的留言
drop policy if exists "Users can create own notes" on public.notes;
create policy "Users can create own notes"
  on public.notes for insert
  with check (auth.uid() = user_id);

-- 6.3 用戶只能修改自己的留言
drop policy if exists "Users can update own notes" on public.notes;
create policy "Users can update own notes"
  on public.notes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6.4 用戶只能刪除自己的留言
drop policy if exists "Users can delete own notes" on public.notes;
create policy "Users can delete own notes"
  on public.notes for delete
  using (auth.uid() = user_id);

-- ============================================
-- 7. 創建觸發器函數（自動創建用戶 profile）
-- ============================================
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, created_by)
  values (new.id, new.email, 'trigger')
  on conflict (id) do update
  set email = excluded.email,
      created_by = case 
        when public.profiles.created_by is null then 'trigger'
        else public.profiles.created_by
      end;
  return new;
end;
$$ language plpgsql security definer;

-- ============================================
-- 8. 創建觸發器（監聽 auth.users 表的插入事件）
-- ============================================
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================
-- 9. 為現有用戶創建 profile（如果有的話）
-- ============================================
-- 如果您的 auth.users 表中已經有用戶，執行此 SQL 為他們創建 profile
-- 標記為 'migration' 表示這是遷移時創建的
insert into public.profiles (id, email, created_by)
select id, email, 'migration'
from auth.users
where id not in (select id from public.profiles)
on conflict (id) do nothing;

-- ============================================
-- 10. 啟用 Real-time 功能（即時更新）
-- ============================================
-- 將 notes 表添加到 supabase_realtime publication
-- 這樣才能使用 Supabase Real-time 功能監聽表的變化
-- 已經加入過就略過，整份腳本才能重複執行
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
    and schemaname = 'public'
    and tablename = 'notes'
  ) then
    alter publication supabase_realtime add table public.notes;
  end if;
end $$;

-- ============================================
-- 完成！
-- ============================================
-- 現在當用戶通過第三方登入（如 Google）註冊時，
-- 會自動創建對應的 profile。
-- 
-- 表關係：
-- - profiles.id = auth.users.id（主鍵）
-- - notes.user_id = auth.users.id
-- - 通過 notes.user_id = profiles.id 可以 JOIN 獲取 profiles.email
-- 
-- 注意：
-- - 如果用戶已經存在但沒有 profile，上面的 SQL 會為他們創建（標記為 'migration'）
-- - 代碼中也會自動檢查並創建 profile（ensureProfile 函數，標記為 'manual'）
-- - created_by 字段用於區分創建方式：
--   * 'trigger': 由觸發器自動創建（新用戶註冊時）
--   * 'manual': 由代碼手動創建（ensureProfile 函數）
--   * 'migration': 由遷移 SQL 創建（現有用戶）
-- 
-- Real-time 功能：
-- - 已將 notes 表添加到 supabase_realtime publication
-- - 現在可以使用 Supabase Real-time 監聽 notes 表的變化（INSERT、UPDATE、DELETE）
-- - 客戶端代碼會自動收到實時更新，無需手動刷新
-- ============================================
