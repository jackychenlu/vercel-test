# Security Policy

## 回報漏洞

發現安全問題請不要開公開 issue，改用 GitHub 的
[Private vulnerability reporting](https://github.com/jackychenlu/vercel-test/security/advisories/new)
私下回報，並附上重現步驟與影響範圍。維護者會盡快確認與修復。

## 支援範圍

僅最新 main 分支版本接受安全修復。

## 使用者注意事項

- Supabase anon key 是公開金鑰，安全性靠 RLS 策略；不要把 service_role key 放進前端或 `NEXT_PUBLIC_*` 變數。\n- 部署前確認 `setup.sql` 的 RLS 已啟用，且 Google OAuth redirect URI 只允許自己的網域。
