import { supabase } from '@/supabase/client';

export type ProjectMember = {
  id: string;
  project_id: string;
  user_id: string | null;
  member_name: string | null;
  role: 'manager' | 'member';
  created_at: string;
};

/**
 * 通过 user_id 添加项目成员（旧方式，用于已注册用户）
 */
export async function addProjectMember(projectId: string, userId: string, role: 'manager' | 'member' = 'member'): Promise<ProjectMember> {
  const { data, error } = await supabase
    .from('project_members')
    .insert({ project_id: projectId, user_id: userId, role })
    .select()
    .single();

  if (error) throw new Error(`添加项目成员失败: ${error.message}`);
  if (!data) throw new Error('添加项目成员失败：可能被 RLS 策略拦截');
  return data;
}

/**
 * 通过姓名添加项目成员（新方式，用于组织架构中尚未注册的用户）
 */
export async function addProjectMemberByName(projectId: string, memberName: string, role: 'manager' | 'member' = 'member'): Promise<ProjectMember> {
  const { data, error } = await supabase
    .from('project_members')
    .insert({ project_id: projectId, member_name: memberName, role })
    .select()
    .single();

  if (error) throw new Error(`添加项目成员失败: ${error.message}`);
  if (!data) throw new Error('添加项目成员失败：可能被 RLS 策略拦截');
  return data;
}

export async function removeProjectMember(projectId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('project_members')
    .delete()
    .eq('project_id', projectId)
    .eq('user_id', userId);

  if (error) throw new Error(`移除项目成员失败: ${error.message}`);
}

/**
 * 通过姓名移除项目成员
 */
export async function removeProjectMemberByName(projectId: string, memberName: string): Promise<void> {
  const { error } = await supabase
    .from('project_members')
    .delete()
    .eq('project_id', projectId)
    .eq('member_name', memberName);

  if (error) throw new Error(`移除项目成员失败: ${error.message}`);
}

export async function getProjectMembers(projectId: string): Promise<ProjectMember[]> {
  const { data, error } = await supabase
    .from('project_members')
    .select('*')
    .eq('project_id', projectId);
  
  if (error) throw new Error(`查询项目成员失败: ${error.message}`);
  return data ?? [];
}

export async function getUserProjects(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('project_members')
    .select('project_id')
    .eq('user_id', userId);

  if (error) throw new Error(`查询用户参与的项目失败: ${error.message}`);
  return data?.map((item) => item.project_id) ?? [];
}

/**
 * 根据用户姓名查询参与的项目（用于工时填报）
 */
export async function getUserProjectsByName(userName: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('project_members')
    .select('project_id')
    .eq('member_name', userName);

  if (error) throw new Error(`查询用户参与的项目失败: ${error.message}`);
  return data?.map((item) => item.project_id) ?? [];
}
