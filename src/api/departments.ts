import { supabase } from '@/supabase/client';
import type { Database } from '@/supabase/types';

export type Department = Database['public']['Tables']['departments']['Row'];
export type DepartmentInsert = Database['public']['Tables']['departments']['Insert'];
export type DepartmentUpdate = Database['public']['Tables']['departments']['Update'];

/**
 * 获取所有部门（树状结构）
 */
export async function listDepartments(): Promise<Department[]> {
  const { data, error } = await supabase
    .from('departments')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) throw new Error(`查询部门失败: ${error.message}`);
  return data ?? [];
}

/**
 * 获取单个部门
 */
export async function getDepartment(id: string): Promise<Department | null> {
  const { data, error } = await supabase
    .from('departments')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`查询部门详情失败: ${error.message}`);
  return data;
}

/**
 * 创建部门
 */
export async function createDepartment(input: DepartmentInsert): Promise<Department> {
  const { data, error } = await supabase
    .from('departments')
    .insert(input)
    .select()
    .single();
  if (error) throw new Error(`创建部门失败: ${error.message}`);
  if (!data) throw new Error('创建部门失败');
  return data;
}

/**
 * 更新部门
 */
export async function updateDepartment(id: string, input: DepartmentUpdate): Promise<Department> {
  const { data, error } = await supabase
    .from('departments')
    .update(input)
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error(`更新部门失败: ${error.message}`);
  if (!data) throw new Error('更新部门失败');
  return data;
}

/**
 * 删除部门
 */
export async function deleteDepartment(id: string): Promise<void> {
  const { error } = await supabase.from('departments').delete().eq('id', id);
  if (error) throw new Error(`删除部门失败: ${error.message}`);
}

/**
 * 构建部门树（将扁平列表转换为树状结构）
 */
export function buildDepartmentTree(departments: Department[]): Array<Department & { children?: Array<Department & { children?: any[] }> }> {
  const departmentMap = new Map<string, Department & { children?: any[] }>();
  const rootDepartments: Array<Department & { children?: any[] }> = [];

  // 初始化所有部门
  departments.forEach((dept) => {
    departmentMap.set(dept.id, { ...dept, children: [] });
  });

  // 构建树状结构
  departments.forEach((dept) => {
    const node = departmentMap.get(dept.id)!;
    if (dept.parent_id && departmentMap.has(dept.parent_id)) {
      const parent = departmentMap.get(dept.parent_id)!;
      parent.children?.push(node);
    } else {
      rootDepartments.push(node);
    }
  });

  return rootDepartments;
}
