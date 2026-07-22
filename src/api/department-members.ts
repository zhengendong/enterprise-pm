import { supabase } from '@/supabase/client';
import type { Database } from '@/supabase/types';

export type DepartmentMember = Database['public']['Tables']['department_members']['Row'];
export type DepartmentMemberInsert = Database['public']['Tables']['department_members']['Insert'];
export type DepartmentMemberUpdate = Database['public']['Tables']['department_members']['Update'];

/**
 * 获取部门的所有成员
 */
export async function getDepartmentMembers(departmentId: string): Promise<DepartmentMember[]> {
  const { data, error } = await supabase
    .from('department_members')
    .select('*')
    .eq('department_id', departmentId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(`查询部门成员失败: ${error.message}`);
  return data ?? [];
}

/**
 * 获取用户所属的所有部门（通过姓名匹配）
 */
export async function getUserDepartmentsByUserName(userName: string): Promise<DepartmentMember[]> {
  const { data, error } = await supabase
    .from('department_members')
    .select('*')
    .eq('member_name', userName)
    .order('created_at', { ascending: true });
  if (error) throw new Error(`查询用户部门失败: ${error.message}`);
  return data ?? [];
}

/**
 * 添加部门成员（存储姓名）
 */
export async function addDepartmentMember(
  departmentId: string,
  memberName: string,
  position?: string
): Promise<DepartmentMember> {
  const { data, error } = await supabase
    .from('department_members')
    .insert({
      department_id: departmentId,
      member_name: memberName,
      position: position || null,
    })
    .select()
    .single();
  if (error) throw new Error(`添加部门成员失败: ${error.message}`);
  if (!data) throw new Error('添加部门成员失败');
  return data;
}

/**
 * 移除部门成员（通过 ID）
 */
export async function removeDepartmentMember(memberId: string): Promise<void> {
  const { error } = await supabase
    .from('department_members')
    .delete()
    .eq('id', memberId);
  if (error) throw new Error(`移除部门成员失败: ${error.message}`);
}

/**
 * 更新部门成员职位
 */
export async function updateDepartmentMemberPosition(
  memberId: string,
  position: string
): Promise<DepartmentMember> {
  const { data, error } = await supabase
    .from('department_members')
    .update({ position })
    .eq('id', memberId)
    .select()
    .single();
  if (error) throw new Error(`更新成员职位失败: ${error.message}`);
  if (!data) throw new Error('更新成员职位失败');
  return data;
}

/**
 * 更新部门成员（姓名和/或职位）
 */
export async function updateDepartmentMember(
  memberId: string,
  updates: { member_name?: string; position?: string | null }
): Promise<DepartmentMember> {
  const updateData: DepartmentMemberUpdate = {};
  if (updates.member_name !== undefined) {
    updateData.member_name = updates.member_name;
  }
  if (updates.position !== undefined) {
    updateData.position = updates.position;
  }
  const { data, error } = await supabase
    .from('department_members')
    .update(updateData)
    .eq('id', memberId)
    .select()
    .single();
  if (error) throw new Error(`更新成员失败: ${error.message}`);
  if (!data) throw new Error('更新成员失败');
  return data;
}

/**
 * 检查组织架构中某姓名是否已被其他用户占用
 * （通过 department_members.user_id 是否指向非当前用户判断）
 */
export async function isMemberNameTakenByOther(
  memberName: string,
  currentUserId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from('department_members')
    .select('id')
    .eq('member_name', memberName)
    .not('user_id', 'is', null)
    .neq('user_id', currentUserId)
    .limit(1);
  if (error) throw new Error(`检查姓名占用失败: ${error.message}`);
  return (data ?? []).length > 0;
}

/**
 * 根据姓名关联用户 ID（用户注册后调用）
 */
export async function linkUserToDepartment(userName: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('department_members')
    .update({ user_id: userId })
    .eq('member_name', userName)
    .is('user_id', null);
  if (error) throw new Error(`关联用户到部门失败: ${error.message}`);
}

/**
 * 批量获取部门及其成员（用于组织架构展示）
 */
export async function getDepartmentsWithMembers(): Promise<
  Array<{
    department: DepartmentMember extends infer T ? T : never;
    members: DepartmentMember[];
  }>
> {
  // 先获取所有部门
  const { data: departments, error: deptError } = await supabase
    .from('departments')
    .select('*')
    .order('created_at', { ascending: true });
  if (deptError) throw new Error(`查询部门失败: ${deptError.message}`);

  // 获取所有成员关系
  const { data: members, error: memberError } = await supabase
    .from('department_members')
    .select('*');
  if (memberError) throw new Error(`查询成员失败: ${memberError.message}`);

  // 按部门分组
  const result = (departments ?? []).map((dept) => ({
    department: dept,
    members: (members ?? []).filter((m) => m.department_id === dept.id),
  }));

  return result;
}
