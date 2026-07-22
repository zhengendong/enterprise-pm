/**
 * 企业工时管理 · 自建 Supabase 客户端
 * 已从 Meoo Cloud 迁出，指向独立 Supabase 项目。
 * anon public key 在 Supabase 后台 Settings → API → Project API keys 获取。
 */

import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

// 自建 Supabase 项目地址（不要带 /sb-api 后缀）
const SELF_SUPABASE_URL = 'https://zicgagtsmuxfajhrjftn.supabase.co';
// 自建 Supabase 项目的 publishable key（Settings → API → anon/public）
// 注意：这是前端 key，可被逆向获取，仅限客户端使用；service_role 密钥只能放云函数。
const SELF_SUPABASE_ANON_KEY = 'sb_publishable_nPf5D3IH3D0ajkUBEjUgPQ_P5HVGLrC';

export function getSupabaseUrl(): string {
  return SELF_SUPABASE_URL;
}

export const supabaseUrl = getSupabaseUrl();
export const supabaseAnonKey =
  (window as any).__SUPABASE_ANON_KEY__ || SELF_SUPABASE_ANON_KEY;

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});
