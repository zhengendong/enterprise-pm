import { supabase } from '@/supabase/client';
import type { Database } from '@/supabase/types';

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(`查询用户资料失败: ${error.message}`);
  return data;
}

export async function updateProfile(userId: string, input: ProfileUpdate): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update(input)
    .eq('id', userId)
    .select()
    .single();
  if (error) throw new Error(`更新用户资料失败: ${error.message}`);
  if (!data) throw new Error('更新用户资料失败：可能被 RLS 策略拦截');
  return data;
}

export async function listProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(`查询用户列表失败: ${error.message}`);
  return data ?? [];
}
