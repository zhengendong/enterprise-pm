import { useState, useEffect } from 'react';
import Taro, { useLoad } from '@tarojs/taro';
import { View, Text, Input, Picker } from '@tarojs/components';
import { useAuthStore } from '@/store/auth-store';
import { getProject, updateProject } from '@/api/projects';
import type { Project } from '@/api/projects';
import { getProjectMembers, addProjectMemberByName, removeProjectMemberByName } from '@/api/project-members';
import { listDepartments, buildDepartmentTree, type Department } from '@/api/departments';
import { getDepartmentMembers, type DepartmentMember } from '@/api/department-members';

const statusOptions = [
  { label: '进行中', value: 'active' },
  { label: '已完成', value: 'completed' },
  { label: '已暂停', value: 'paused' },
  { label: '已取消', value: 'cancelled' },
];

type DepartmentNode = Department & { children?: DepartmentNode[] };

export default function EditProjectPage() {
  const { user } = useAuthStore();
  const [project, setProject] = useState<Project | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [budget, setBudget] = useState('');
  const [statusIndex, setStatusIndex] = useState(0);
  
  // 负责人：只能从组织架构中选择
  const [managerName, setManagerName] = useState('');
  const [departments, setDepartments] = useState<DepartmentNode[]>([]);
  const [departmentMembersMap, setDepartmentMembersMap] = useState<Map<string, DepartmentMember[]>>(new Map());
  const [showOrgSelector, setShowOrgSelector] = useState(false);
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  
  // 参与者：只能从组织架构中选择
  const [participantList, setParticipantList] = useState<Array<{ name: string }>>([]);
  const [showParticipantSelector, setShowParticipantSelector] = useState(false);
  const [selectedParticipantDeptId, setSelectedParticipantDeptId] = useState<string | null>(null);
  
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  useLoad(async (options) => {
    const id = options.id as string;
    if (!id) {
      Taro.showToast({ title: '项目ID不存在', icon: 'none' });
      return;
    }
    
    try {
      // 加载项目数据
      const projectData = await getProject(id);
      setProject(projectData);
      setName(projectData.name);
      setDescription(projectData.description || '');
      setCustomerName(projectData.customer_name || '');
      setBudget(projectData.budget ? String(projectData.budget) : '');
      
      // 设置状态索引
      const statusIdx = statusOptions.findIndex(o => o.value === projectData.status);
      setStatusIndex(statusIdx >= 0 ? statusIdx : 0);
      
      // 加载负责人信息（现在是基于姓名的）
      if (projectData.manager_id) {
        const profiles = await listProfiles();
        const manager = profiles.find(p => p.id === projectData.manager_id);
        if (manager) {
          setManagerName(manager.name || manager.username || '');
        }
      }
      
      // 加载部门数据
      const departmentsData = await listDepartments();
      
      // 构建部门树
      const deptTree = buildDepartmentTree(departmentsData);
      setDepartments(deptTree);
      
      // 加载每个部门的成员（存储的是姓名）
      const membersMap = new Map<string, DepartmentMember[]>();
      for (const dept of departmentsData) {
        try {
          const members = await getDepartmentMembers(dept.id);
          membersMap.set(dept.id, members);
        } catch (e) {
          console.error(`加载部门 ${dept.name} 成员失败:`, e);
        }
      }
      setDepartmentMembersMap(membersMap);
      
      // 加载项目成员（暂时保留，后续需要调整）
      try {
        const members = await getProjectMembers(id);
        const participants = members.filter(m => m.role === 'member');
        
        // 构建参与者列表（基于姓名）
        const participantData: Array<{ name: string }> = [];
        const profiles = await listProfiles();
        for (const member of participants) {
          const profile = profiles.find(u => u.id === member.user_id);
          if (profile) {
            participantData.push({ name: profile.name || profile.username || '未知' });
          }
        }
        setParticipantList(participantData);
      } catch (e) {
        console.error('加载项目成员失败:', e);
      }
      
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      setInitialLoading(false);
    }
  });

  // 从组织架构选择负责人
  function handleSelectManager(memberName: string) {
    setManagerName(memberName);
    setShowOrgSelector(false);
    setSelectedDeptId(null);
  }

  // 从组织架构选择参与者
  function handleSelectParticipant(memberName: string) {
    // 检查是否已存在
    if (participantList.some(p => p.name === memberName)) {
      Taro.showToast({ title: '该参与者已添加', icon: 'none' });
      return;
    }

    setParticipantList(prev => [...prev, { name: memberName }]);
    setShowParticipantSelector(false);
    setSelectedParticipantDeptId(null);
  }

  // 移除参与者
  function removeParticipant(index: number) {
    setParticipantList(prev => prev.filter((_, i) => i !== index));
  }

  // 渲染部门树用于选择器
  function renderDepartmentTreeForSelector(
    depts: DepartmentNode[],
    level: number = 0,
    onSelect: (memberName: string) => void,
    selectedName?: string
  ): JSX.Element[] {
    return depts.flatMap((dept) => {
      const memberCount = (departmentMembersMap.get(dept.id) || []).length;
      const items: JSX.Element[] = [
        <View
          key={dept.id}
          className="flex items-center justify-between p-2 rounded bg-secondary"
          style={{ marginLeft: `${level * 16}px` }}
          onClick={() => {
            if (onSelect === handleSelectManager) {
              setSelectedDeptId(dept.id);
            } else {
              setSelectedParticipantDeptId(dept.id);
            }
          }}
        >
          <View className="flex-1">
            <Text className="text-sm text-foreground">{dept.name}</Text>
            <Text className="text-xs text-muted-foreground ml-2">({memberCount}人)</Text>
          </View>
          <Text className="text-xs text-primary">查看成员 ›</Text>
        </View>,
      ];

      if (dept.children && dept.children.length > 0) {
        items.push(...renderDepartmentTreeForSelector(dept.children, level + 1, onSelect, selectedName));
      }

      return items;
    });
  }

  async function handleSubmit() {
    if (!name.trim()) {
      Taro.showToast({ title: '请输入项目名称', icon: 'none' });
      return;
    }

    if (!user) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    if (!managerName.trim()) {
      Taro.showToast({ title: '请选择项目负责人', icon: 'none' });
      return;
    }

    if (!project) {
      return;
    }

    setLoading(true);
    try {
      // 1. 更新项目基本信息
      await updateProject(project.id, {
        name: name.trim(),
        description: description.trim() || null,
        customer_name: customerName.trim() || null,
        manager_id: null,
        budget: budget ? parseFloat(budget) : null,
        status: statusOptions[statusIndex].value,
      });

      // 2. 同步 project_members（基于姓名）
      const currentMembers = await getProjectMembers(project.id);

      // 构建期望的成员列表（使用姓名作为 key）
      const expectedMemberNames = new Map<string, 'manager' | 'member'>();
      expectedMemberNames.set(managerName, 'manager');
      for (const participant of participantList) {
        if (participant.name !== managerName) {
          expectedMemberNames.set(participant.name, 'member');
        }
      }

      // 计算需要添加的成员
      const currentMemberNameMap = new Map(
        currentMembers.map(m => [m.member_name, m])
      );

      for (const [memberName, role] of expectedMemberNames.entries()) {
        const currentMember = currentMemberNameMap.get(memberName);
        if (!currentMember) {
          await addProjectMemberByName(project.id, memberName, role);
        } else if (currentMember.role !== role) {
          // 角色变化，先删除再添加
          await removeProjectMemberByName(project.id, memberName);
          await addProjectMemberByName(project.id, memberName, role);
        }
      }

      // 计算需要移除的成员（不在期望列表中的）
      for (const member of currentMembers) {
        if (!expectedMemberNames.has(member.member_name || '')) {
          await removeProjectMemberByName(project.id, member.member_name || '');
        }
      }

      Taro.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(() => {
        Taro.navigateBack();
      }, 1500);
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      setLoading(false);
    }
  }

  if (initialLoading) {
    return (
      <View className="min-h-screen flex items-center justify-center">
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  if (!project) {
    return (
      <View className="min-h-screen flex items-center justify-center">
        <Text className="text-muted-foreground">项目不存在</Text>
      </View>
    );
  }

  return (
    <View className="min-h-screen bg-background px-4 py-4">
      <Text className="text-xl font-bold text-foreground block mb-6">编辑项目</Text>

      <View className="space-y-4">
        <View>
          <Text className="text-sm text-muted-foreground block mb-2">项目名称 *</Text>
          <View className="bg-card border border-border rounded-lg p-3">
            <Input
              className="w-full bg-transparent text-foreground"
              placeholder="请输入项目名称"
              value={name}
              onInput={(e) => setName(e.detail.value)}
            />
          </View>
        </View>

        <View>
          <Text className="text-sm text-muted-foreground block mb-2">项目描述</Text>
          <View className="bg-card border border-border rounded-lg p-3">
            <Input
              className="w-full bg-transparent text-foreground"
              placeholder="请输入项目描述（可选）"
              value={description}
              onInput={(e) => setDescription(e.detail.value)}
            />
          </View>
        </View>

        <View>
          <Text className="text-sm text-muted-foreground block mb-2">客户名称</Text>
          <View className="bg-card border border-border rounded-lg p-3">
            <Input
              className="w-full bg-transparent text-foreground"
              placeholder="请输入客户名称（可选）"
              value={customerName}
              onInput={(e) => setCustomerName(e.detail.value)}
            />
          </View>
        </View>

        <View>
          <Text className="text-sm text-muted-foreground block mb-2">项目负责人 *</Text>
          {managerName ? (
            <View className="bg-card border border-border rounded-lg p-3 flex items-center justify-between">
              <Text className="text-foreground">{managerName}</Text>
              <View
                className="i-lucide-x w-5 h-5 text-destructive"
                onClick={() => setManagerName('')}
              />
            </View>
          ) : (
            <View
              className="bg-card border border-border rounded-lg p-3"
              onClick={() => setShowOrgSelector(true)}
            >
              <Text className="text-muted-foreground">点击从组织架构选择</Text>
            </View>
          )}

          {/* 负责人选择器 */}
          {showOrgSelector && departments.length > 0 && (
            <View className="mt-2 max-h-64 overflow-y-auto bg-card border border-border rounded-lg p-3">
              {selectedDeptId ? (
                <View>
                  <View className="flex items-center justify-between mb-2">
                    <Text className="text-xs text-muted-foreground">
                      {departments.find((d) => d.id === selectedDeptId)?.name} 的成员
                    </Text>
                    <View
                      className="px-2 py-1 bg-primary-soft rounded"
                      onClick={() => setSelectedDeptId(null)}
                    >
                      <Text className="text-xs text-primary">返回部门列表</Text>
                    </View>
                  </View>
                  <View className="space-y-1">
                    {(departmentMembersMap.get(selectedDeptId) || []).map((member) => (
                      <View
                        key={member.id}
                        className={`p-2 rounded ${
                          managerName === member.member_name ? 'bg-primary-soft' : 'bg-secondary'
                        }`}
                        onClick={() => handleSelectManager(member.member_name)}
                      >
                        <Text className="text-sm text-foreground">
                          {member.member_name}
                        </Text>
                        {member.position && (
                          <Text className="text-xs text-muted-foreground ml-2">({member.position})</Text>
                        )}
                      </View>
                    ))}
                    {(departmentMembersMap.get(selectedDeptId) || []).length === 0 && (
                      <Text className="text-xs text-muted-foreground p-2">该部门暂无成员</Text>
                    )}
                  </View>
                </View>
              ) : (
                <View className="space-y-1">
                  {renderDepartmentTreeForSelector(departments, 0, handleSelectManager, managerName)}
                </View>
              )}
            </View>
          )}
        </View>

        <View>
          <Text className="text-sm text-muted-foreground block mb-2">项目参与者（可多选）</Text>

          {/* 已添加的参与者列表 */}
          {participantList.length > 0 && (
            <View className="mb-3">
              <View className="space-y-2">
                {participantList.map((p, index) => (
                  <View key={index} className="flex items-center justify-between bg-secondary rounded-lg p-3">
                    <Text className="text-sm text-foreground flex-1">{p.name}</Text>
                    <View
                      className="i-lucide-x w-5 h-5 text-destructive"
                      onClick={() => removeParticipant(index)}
                    />
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* 添加参与者按钮 */}
          <View
            className="bg-card border border-border rounded-lg p-3"
            onClick={() => setShowParticipantSelector(true)}
          >
            <Text className="text-primary">+ 从组织架构选择参与者</Text>
          </View>

          {/* 参与者选择器 */}
          {showParticipantSelector && departments.length > 0 && (
            <View className="mt-2 max-h-64 overflow-y-auto bg-card border border-border rounded-lg p-3">
              {selectedParticipantDeptId ? (
                <View>
                  <View className="flex items-center justify-between mb-2">
                    <Text className="text-xs text-muted-foreground">
                      {departments.find((d) => d.id === selectedParticipantDeptId)?.name} 的成员
                    </Text>
                    <View
                      className="px-2 py-1 bg-primary-soft rounded"
                      onClick={() => setSelectedParticipantDeptId(null)}
                    >
                      <Text className="text-xs text-primary">返回部门列表</Text>
                    </View>
                  </View>
                  <View className="space-y-1">
                    {(departmentMembersMap.get(selectedParticipantDeptId) || []).map((member) => {
                      const isSelected = participantList.some(p => p.name === member.member_name);
                      return (
                        <View
                          key={member.id}
                          className={`p-2 rounded ${
                            isSelected ? 'bg-primary-soft' : 'bg-secondary'
                          }`}
                          onClick={() => !isSelected && handleSelectParticipant(member.member_name)}
                        >
                          <Text className="text-sm text-foreground">
                            {member.member_name}
                          </Text>
                          {member.position && (
                            <Text className="text-xs text-muted-foreground ml-2">({member.position})</Text>
                          )}
                          {isSelected && (
                            <Text className="text-xs text-primary ml-2">已添加</Text>
                          )}
                        </View>
                      );
                    })}
                    {(departmentMembersMap.get(selectedParticipantDeptId) || []).length === 0 && (
                      <Text className="text-xs text-muted-foreground p-2">该部门暂无成员</Text>
                    )}
                  </View>
                </View>
              ) : (
                <View className="space-y-1">
                  {renderDepartmentTreeForSelector(departments, 0, handleSelectParticipant)}
                </View>
              )}
            </View>
          )}
        </View>

        <View>
          <Text className="text-sm text-muted-foreground block mb-2">项目预算</Text>
          <View className="bg-card border border-border rounded-lg p-3">
            <Input
              className="w-full bg-transparent text-foreground"
              type="digit"
              placeholder="请输入预算金额（可选）"
              value={budget}
              onInput={(e) => setBudget(e.detail.value)}
            />
          </View>
        </View>

        <View>
          <Text className="text-sm text-muted-foreground block mb-2">项目状态</Text>
          <Picker
            mode="selector"
            range={statusOptions.map((o) => o.label)}
            value={statusIndex}
            onChange={(e) => setStatusIndex(e.detail.value)}
          >
            <View className="bg-card border border-border rounded-lg p-3">
              <Text className="text-foreground">{statusOptions[statusIndex].label}</Text>
            </View>
          </Picker>
        </View>

        <View
          className={`mt-6 py-3 rounded-lg flex items-center justify-center ${
            loading ? 'bg-muted' : 'bg-primary'
          }`}
          onClick={!loading ? handleSubmit : undefined}
        >
          <Text className="text-white font-medium">
            {loading ? '保存中...' : '保存修改'}
          </Text>
        </View>
      </View>
    </View>
  );
}
