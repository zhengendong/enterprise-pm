import { supabase } from '@/supabase/client';
import type { Database } from '@/supabase/types';

export type Project = Database['public']['Tables']['projects']['Row'];
export type ProjectInsert = Database['public']['Tables']['projects']['Insert'];
export type ProjectUpdate = Database['public']['Tables']['projects']['Update'];

export async function listProjects(): Promise<Project[]> {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(`查询项目失败: ${error.message}`);
  return data ?? [];
}

export async function getProject(id: string): Promise<Project | null> {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`查询项目详情失败: ${error.message}`);
  return data;
}

export async function createProject(input: ProjectInsert): Promise<Project> {
  const { data, error } = await supabase
    .from('projects')
    .insert(input)
    .select()
    .single();
  if (error) throw new Error(`创建项目失败: ${error.message}`);
  if (!data) throw new Error('创建项目失败：可能被 RLS 策略拦截');
  return data;
}

export async function updateProject(id: string, input: ProjectUpdate): Promise<Project> {
  const { data, error } = await supabase
    .from('projects')
    .update(input)
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error(`更新项目失败: ${error.message}`);
  if (!data) throw new Error('更新项目失败：可能被 RLS 策略拦截');
  return data;
}

export async function deleteProject(id: string): Promise<void> {
  const { error } = await supabase.from('projects').delete().eq('id', id);
  if (error) throw new Error(`删除项目失败: ${error.message}`);
}
