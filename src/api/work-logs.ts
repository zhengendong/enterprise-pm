import { supabase } from '@/supabase/client';
import type { Database } from '@/supabase/types';

export type WorkLog = Database['public']['Tables']['work_logs']['Row'];
export type WorkLogInsert = Database['public']['Tables']['work_logs']['Insert'];
export type WorkLogUpdate = Database['public']['Tables']['work_logs']['Update'];

export async function listWorkLogs(userId?: string): Promise<WorkLog[]> {
  let query = supabase.from('work_logs').select('*').order('work_date', { ascending: false });
  if (userId) {
    query = query.eq('user_id', userId);
  }
  const { data, error } = await query;
  if (error) throw new Error(`查询工时记录失败: ${error.message}`);
  return data ?? [];
}

export async function listWorkLogsByProject(projectId: string): Promise<WorkLog[]> {
  const { data, error } = await supabase
    .from('work_logs')
    .select('*')
    .eq('project_id', projectId)
    .order('work_date', { ascending: false });
  if (error) throw new Error(`查询项目工时失败: ${error.message}`);
  return data ?? [];
}

export async function createWorkLog(input: WorkLogInsert): Promise<WorkLog> {
  const { data, error } = await supabase
    .from('work_logs')
    .insert(input)
    .select()
    .single();
  if (error) throw new Error(`登记工时失败: ${error.message}`);
  if (!data) throw new Error('登记工时失败：可能被 RLS 策略拦截');
  return data;
}

export async function updateWorkLog(id: string, input: WorkLogUpdate): Promise<WorkLog> {
  const { data, error } = await supabase
    .from('work_logs')
    .update(input)
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error(`更新工时失败: ${error.message}`);
  if (!data) throw new Error('更新工时失败：可能被 RLS 策略拦截');
  return data;
}

export async function deleteWorkLog(id: string): Promise<void> {
  const { error } = await supabase.from('work_logs').delete().eq('id', id);
  if (error) throw new Error(`删除工时失败: ${error.message}`);
}

export async function getUserWorkHours(userId: string): Promise<number> {
  const { data, error } = await supabase
    .from('work_logs')
    .select('hours')
    .eq('user_id', userId);
  if (error) throw new Error(`查询用户总工时失败: ${error.message}`);
  return data?.reduce((sum, log) => sum + Number(log.hours), 0) ?? 0;
}

export async function getProjectWorkHours(projectId: string): Promise<number> {
  const { data, error } = await supabase
    .from('work_logs')
    .select('hours')
    .eq('project_id', projectId);
  if (error) throw new Error(`查询项目总工时失败: ${error.message}`);
  return data?.reduce((sum, log) => sum + Number(log.hours), 0) ?? 0;
}
