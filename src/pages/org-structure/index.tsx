import { useState, useEffect } from 'react';
import Taro, { useLoad } from '@tarojs/taro';
import { View, Text, ScrollView, Input } from '@tarojs/components';
import { useAuthStore } from '@/store/auth-store';
import { checkUserRole } from '@/api/user-roles';
import {
  listDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  buildDepartmentTree,
  type Department,
} from '@/api/departments';
import {
  getDepartmentMembers,
  addDepartmentMember,
  removeDepartmentMember,
  updateDepartmentMember,
  type DepartmentMember,
} from '@/api/department-members';

type DepartmentNode = Department & { children?: DepartmentNode[] };

export default function OrgStructurePage() {
  const { user } = useAuthStore();
  const [isAdmin, setIsAdmin] = useState(false);
  const [departments, setDepartments] = useState<DepartmentNode[]>([]);
  const [loading, setLoading] = useState(true);

  // 模态框状态
  const [showAddDeptModal, setShowAddDeptModal] = useState(false);
  const [showEditDeptModal, setShowEditDeptModal] = useState(false);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [showEditMemberModal, setShowEditMemberModal] = useState(false);
  const [currentDeptId, setCurrentDeptId] = useState<string | null>(null);
  const [currentParentId, setCurrentParentId] = useState<string | null>(null);
  const [editingMember, setEditingMember] = useState<DepartmentMember | null>(null);

  // 表单状态
  const [deptName, setDeptName] = useState('');
  const [memberName, setMemberName] = useState('');
  const [position, setPosition] = useState('');
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberPosition, setEditMemberPosition] = useState('');

  useLoad(async () => {
    if (!user) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    // 检查管理员权限
    try {
      const admin = await checkUserRole(user.id, 'admin');
      setIsAdmin(admin);
      if (!admin) {
        Taro.showToast({ title: '仅管理员可访问', icon: 'none' });
        setTimeout(() => Taro.navigateBack(), 1500);
        return;
      }
    } catch (e) {
      console.error('检查权限失败:', e);
    }

    await loadData();
  });

  async function loadData() {
    setLoading(true);
    try {
      const deptsData = await listDepartments();
      // 构建树状结构
      const tree = buildDepartmentTree(deptsData);
      setDepartments(tree);
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      setLoading(false);
    }
  }

  // 添加部门
  async function handleAddDepartment() {
    if (!deptName.trim()) {
      Taro.showToast({ title: '请输入部门名称', icon: 'none' });
      return;
    }

    try {
      await createDepartment({
        name: deptName.trim(),
        parent_id: currentParentId || null,
      });
      Taro.showToast({ title: '添加成功', icon: 'success' });
      setShowAddDeptModal(false);
      setDeptName('');
      setCurrentParentId(null);
      await loadData();
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    }
  }

  // 编辑部门
  async function handleEditDepartment() {
    if (!currentDeptId || !deptName.trim()) {
      Taro.showToast({ title: '请输入部门名称', icon: 'none' });
      return;
    }

    try {
      await updateDepartment(currentDeptId, { name: deptName.trim() });
      Taro.showToast({ title: '更新成功', icon: 'success' });
      setShowEditDeptModal(false);
      setDeptName('');
      setCurrentDeptId(null);
      await loadData();
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    }
  }

  // 删除部门
  async function handleDeleteDepartment(deptId: string) {
    Taro.showModal({
      title: '确认删除',
      content: '删除部门会同时删除其子部门和成员关系，确定要删除吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await deleteDepartment(deptId);
            Taro.showToast({ title: '删除成功', icon: 'success' });
            await loadData();
          } catch (e) {
            Taro.showToast({ title: (e as Error).message, icon: 'none' });
          }
        }
      },
    });
  }

  // 添加成员
  async function handleAddMember() {
    if (!currentDeptId || !memberName.trim()) {
      Taro.showToast({ title: '请输入成员姓名', icon: 'none' });
      return;
    }

    try {
      await addDepartmentMember(currentDeptId, memberName.trim(), position.trim() || undefined);
      Taro.showToast({ title: '添加成功', icon: 'success' });
      setShowAddMemberModal(false);
      setMemberName('');
      setPosition('');
      setCurrentDeptId(null);
      await loadData();
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    }
  }

  // 移除成员
  async function handleRemoveMember(memberId: string) {
    try {
      await removeDepartmentMember(memberId);
      Taro.showToast({ title: '移除成功', icon: 'success' });
      await loadData();
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    }
  }

  // 打开编辑成员模态框
  function handleEditMember(member: DepartmentMember) {
    setEditingMember(member);
    setEditMemberName(member.member_name);
    setEditMemberPosition(member.position || '');
    setShowEditMemberModal(true);
  }

  // 提交编辑成员
  async function handleUpdateMember() {
    if (!editingMember) return;
    const newName = editMemberName.trim();
    if (!newName) {
      Taro.showToast({ title: '请输入成员姓名', icon: 'none' });
      return;
    }
    try {
      await updateDepartmentMember(editingMember.id, {
        member_name: newName,
        position: editMemberPosition.trim() || null,
      });
      Taro.showToast({ title: '更新成功', icon: 'success' });
      setShowEditMemberModal(false);
      setEditingMember(null);
      setEditMemberName('');
      setEditMemberPosition('');
      await loadData();
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    }
  }

  // 渲染部门树节点
  function renderDepartmentNode(dept: DepartmentNode, level: number = 0) {
    return (
      <View key={dept.id} className="mb-2">
        <View
          className="bg-card border border-border rounded-lg p-3"
          style={{ marginLeft: `${level * 16}px` }}
        >
          <View className="flex items-center justify-between">
            <View className="flex-1">
              <Text className="text-base font-medium text-foreground">{dept.name}</Text>
              <Text className="text-xs text-muted-foreground ml-2">
                ({dept.children?.length || 0} 个子部门)
              </Text>
            </View>
            <View className="flex gap-2">
              <View
                className="px-2 py-1 bg-primary-soft rounded"
                onClick={() => {
                  setCurrentParentId(dept.id);
                  setShowAddDeptModal(true);
                }}
              >
                <Text className="text-xs text-primary">+子部门</Text>
              </View>
              <View
                className="px-2 py-1 bg-secondary rounded"
                onClick={() => {
                  setCurrentDeptId(dept.id);
                  setDeptName(dept.name);
                  setShowEditDeptModal(true);
                }}
              >
                <Text className="text-xs text-foreground">编辑</Text>
              </View>
              <View
                className="px-2 py-1 bg-destructive-soft rounded"
                onClick={() => handleDeleteDepartment(dept.id)}
              >
                <Text className="text-xs text-destructive">删除</Text>
              </View>
            </View>
          </View>

          {/* 显示部门成员 */}
          <DepartmentMembers
            deptId={dept.id}
            onRemove={handleRemoveMember}
            onEdit={handleEditMember}
            onAddMember={(id) => {
              setCurrentDeptId(id);
              setShowAddMemberModal(true);
            }}
          />
        </View>

        {/* 递归渲染子部门 */}
        {dept.children && dept.children.length > 0 && (
          <View className="mt-2">
            {dept.children.map((child) => renderDepartmentNode(child, level + 1))}
          </View>
        )}
      </View>
    );
  }

  if (loading) {
    return (
      <View className="min-h-screen flex items-center justify-center">
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  return (
    <ScrollView className="min-h-screen bg-background px-4 py-4">
      <View className="flex items-center justify-between mb-4">
        <Text className="text-xl font-bold text-foreground">组织架构管理</Text>
        <View
          className="px-4 py-2 bg-primary rounded-lg"
          onClick={() => {
            setCurrentParentId(null);
            setShowAddDeptModal(true);
          }}
        >
          <Text className="text-white text-sm">+ 添加根部门</Text>
        </View>
      </View>

      {departments.length === 0 ? (
        <View className="bg-card border border-border rounded-lg p-8 text-center">
          <Text className="text-muted-foreground">暂无部门，请点击右上角添加</Text>
        </View>
      ) : (
        <View>{departments.map((dept) => renderDepartmentNode(dept))}</View>
      )}

      {/* 添加部门模态框 */}
      {showAddDeptModal && (
        <View className="fixed inset-0 bg-black-overlay flex items-center justify-center z-50">
          <View className="bg-card rounded-lg p-6 w-[90%] max-w-md">
            <Text className="text-lg font-bold text-foreground block mb-4">
              {currentParentId ? '添加子部门' : '添加根部门'}
            </Text>
            <Input
              className="w-full bg-secondary border border-border rounded-lg p-3 mb-4 text-foreground"
              placeholder="请输入部门名称"
              value={deptName}
              onInput={(e) => setDeptName(e.detail.value)}
            />
            <View className="flex gap-3">
              <View
                className="flex-1 py-3 bg-primary rounded-lg flex items-center justify-center"
                onClick={handleAddDepartment}
              >
                <Text className="text-white text-sm">确定</Text>
              </View>
              <View
                className="flex-1 py-3 bg-secondary rounded-lg flex items-center justify-center"
                onClick={() => {
                  setShowAddDeptModal(false);
                  setDeptName('');
                  setCurrentParentId(null);
                }}
              >
                <Text className="text-foreground text-sm">取消</Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* 编辑部门模态框 */}
      {showEditDeptModal && (
        <View className="fixed inset-0 bg-black-overlay flex items-center justify-center z-50">
          <View className="bg-card rounded-lg p-6 w-[90%] max-w-md">
            <Text className="text-lg font-bold text-foreground block mb-4">编辑部门</Text>
            <Input
              className="w-full bg-secondary border border-border rounded-lg p-3 mb-4 text-foreground"
              placeholder="请输入部门名称"
              value={deptName}
              onInput={(e) => setDeptName(e.detail.value)}
            />
            <View className="flex gap-3">
              <View
                className="flex-1 py-3 bg-primary rounded-lg flex items-center justify-center"
                onClick={handleEditDepartment}
              >
                <Text className="text-white text-sm">确定</Text>
              </View>
              <View
                className="flex-1 py-3 bg-secondary rounded-lg flex items-center justify-center"
                onClick={() => {
                  setShowEditDeptModal(false);
                  setDeptName('');
                  setCurrentDeptId(null);
                }}
              >
                <Text className="text-foreground text-sm">取消</Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* 添加成员模态框 */}
      {showAddMemberModal && (
        <View className="fixed inset-0 bg-black-overlay flex items-center justify-center z-50">
          <View className="bg-card rounded-lg p-6 w-[90%] max-w-md">
            <Text className="text-lg font-bold text-foreground block mb-4">添加成员</Text>
            <View className="space-y-3 mb-4">
              <View>
                <Text className="text-sm text-muted-foreground block mb-2">成员姓名 *</Text>
                <Input
                  className="w-full bg-secondary border border-border rounded-lg p-3 text-foreground"
                  placeholder="请输入成员姓名"
                  value={memberName}
                  onInput={(e) => setMemberName(e.detail.value)}
                />
              </View>
              <View>
                <Text className="text-sm text-muted-foreground block mb-2">职位（可选）</Text>
                <Input
                  className="w-full bg-secondary border border-border rounded-lg p-3 text-foreground"
                  placeholder="请输入职位"
                  value={position}
                  onInput={(e) => setPosition(e.detail.value)}
                />
              </View>
            </View>
            <View className="flex gap-3">
              <View
                className="flex-1 py-3 bg-primary rounded-lg flex items-center justify-center"
                onClick={handleAddMember}
              >
                <Text className="text-white text-sm">确定</Text>
              </View>
              <View
                className="flex-1 py-3 bg-secondary rounded-lg flex items-center justify-center"
                onClick={() => {
                  setShowAddMemberModal(false);
                  setMemberName('');
                  setPosition('');
                  setCurrentDeptId(null);
                }}
              >
                <Text className="text-foreground text-sm">取消</Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* 编辑成员模态框 */}
      {showEditMemberModal && editingMember && (
        <View className="fixed inset-0 bg-black-overlay flex items-center justify-center z-50">
          <View className="bg-card rounded-lg p-6 w-[90%] max-w-md">
            <Text className="text-lg font-bold text-foreground block mb-4">编辑成员</Text>
            <View className="space-y-3 mb-4">
              <View>
                <Text className="text-sm text-muted-foreground block mb-2">成员姓名 *</Text>
                <Input
                  className="w-full bg-secondary border border-border rounded-lg p-3 text-foreground"
                  placeholder="请输入成员姓名"
                  value={editMemberName}
                  onInput={(e) => setEditMemberName(e.detail.value)}
                />
              </View>
              <View>
                <Text className="text-sm text-muted-foreground block mb-2">职位（可选）</Text>
                <Input
                  className="w-full bg-secondary border border-border rounded-lg p-3 text-foreground"
                  placeholder="请输入职位"
                  value={editMemberPosition}
                  onInput={(e) => setEditMemberPosition(e.detail.value)}
                />
              </View>
            </View>
            <View className="flex gap-3">
              <View
                className="flex-1 py-3 bg-primary rounded-lg flex items-center justify-center"
                onClick={handleUpdateMember}
              >
                <Text className="text-white text-sm">确定</Text>
              </View>
              <View
                className="flex-1 py-3 bg-secondary rounded-lg flex items-center justify-center"
                onClick={() => {
                  setShowEditMemberModal(false);
                  setEditingMember(null);
                  setEditMemberName('');
                  setEditMemberPosition('');
                }}
              >
                <Text className="text-foreground text-sm">取消</Text>
              </View>
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

// 部门成员组件
function DepartmentMembers({
  deptId,
  onRemove,
  onEdit,
  onAddMember,
}: {
  deptId: string;
  onRemove: (memberId: string) => void;
  onEdit: (member: DepartmentMember) => void;
  onAddMember: (deptId: string) => void;
}) {
  const [members, setMembers] = useState<DepartmentMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadMembers();
  }, [deptId]);

  async function loadMembers() {
    setLoading(true);
    try {
      const membersData = await getDepartmentMembers(deptId);
      setMembers(membersData);
    } catch (e) {
      console.error('加载成员失败:', e);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return <Text className="text-xs text-muted-foreground">加载中...</Text>;
  }

  return (
    <View className="mt-3">
      <View className="flex items-center justify-between mb-2">
        <Text className="text-sm text-muted-foreground">成员 ({members.length})</Text>
        <View
          className="px-2 py-1 bg-primary-soft rounded"
          onClick={() => onAddMember(deptId)}
        >
          <Text className="text-xs text-primary">+ 添加成员</Text>
        </View>
      </View>
      {members.length === 0 ? (
        <Text className="text-xs text-muted-foreground">暂无成员</Text>
      ) : (
        <View className="space-y-1">
          {members.map((member) => (
            <View key={member.id} className="flex items-center justify-between">
              <View className="flex-1">
                <Text className="text-xs text-foreground">• {member.member_name}</Text>
                {member.position && (
                  <Text className="text-xs text-muted-foreground ml-2">({member.position})</Text>
                )}
              </View>
              <View className="flex gap-2">
                <View
                  className="px-2 py-1 bg-secondary rounded"
                  onClick={() => onEdit(member)}
                >
                  <Text className="text-xs text-foreground">编辑</Text>
                </View>
                <View
                  className="px-2 py-1 bg-destructive-soft rounded"
                  onClick={() => onRemove(member.id)}
                >
                  <Text className="text-xs text-destructive">移除</Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
