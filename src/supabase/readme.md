`client.ts` 和 `type.ts` 是自动生成的，禁止任何修改！
`client.ts` 中必须通过
```ts
export function getSupabaseUrl(): string {
  return SELF_SUPABASE_URL; // 已脱离 meoo，固定指向自建 Supabase
}
```
自建库地址固定写在 `src/supabase/client.ts` 的 `SELF_SUPABASE_URL`，不再依赖运行时注入或 vite 插件替换（meoo-supabase-url 插件已删除）。