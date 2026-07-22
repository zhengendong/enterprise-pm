import { supabase } from '@/supabase/client';

export async function checkUserRole(userId: string, role: 'admin' | 'member'): Promise<boolean> {
  console.log('[checkUserRole] 检查用户角色:', userId, role);
  const { data, error } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .eq('role', role)
    .maybeSingle();

  if (error) {
    console.error('[checkUserRole] 检查用户角色失败:', error.message);
    return false;
  }

  console.log('[checkUserRole] 查询结果:', data);
  return !!data;
}

export async function getUserRoles(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId);
  
  if (error) {
    console.error('查询用户角色失败:', error.message);
    return [];
  }
  
  return data?.map((item) => item.role) || [];
}
