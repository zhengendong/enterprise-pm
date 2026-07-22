import { useEffect, useState } from 'react';
import Taro, { useLoad, useDidShow } from '@tarojs/taro';
import { View, Text, ScrollView, Button, Picker } from '@tarojs/components';
import { useAuthStore } from '@/store/auth-store';
import { getProfile, updateProfile, listProfiles } from '@/api/profiles';
import type { Profile } from '@/api/profiles';
import { getUserWorkHours } from '@/api/work-logs';
import { redirectToLogin } from '@/lib/redirect-to-login';
import { checkUserRole } from '@/api/user-roles';
import { linkUserToDepartment, isMemberNameTakenByOther } from '@/api/department-members';
import { listDepartments, buildDepartmentTree, type Department } from '@/api/departments';
import { getDepartmentMembers, type DepartmentMember } from '@/api/department-members';

export default function ProfilePage() {
  const { user, loaded: authLoaded, signOut } = useAuthStore();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [totalHours, setTotalHours] = useState(0);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);

  // 组织架构选择相关
  const [departments, setDepartments] = useState<Array<Department & { children?: any[] }>>([]);
  const [departmentMembersMap, setDepartmentMembersMap] = useState<Map<string, DepartmentMember[]>>(new Map());
  const [showOrgSelector, setShowOrgSelector] = useState(false);
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);

  useLoad(() => {
    console.log('个人中心页加载');
  });

  useDidShow(() => {
    if (authLoaded && user) {
      loadProfile();
      loadTotalHours();
      checkAdminRole();
      loadDepartments();
    }
  });

  async function loadDepartments() {
    try {
      const departmentsData = await listDepartments();
      const deptTree = buildDepartmentTree(departmentsData);
      setDepartments(deptTree);

      // 加载每个部门的成员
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
    } catch (e) {
      console.error('加载组织架构失败:', e);
    }
  }

  // 从组织架构选择姓名
  function handleSelectName(memberName: string) {
    setName(memberName);
    setShowOrgSelector(false);
    setSelectedDeptId(null);
  }

  // 渲染部门树用于选择器
  function renderDepartmentTreeForSelector(
    depts: Array<Department & { children?: any[] }>,
    level: number = 0
  ): JSX.Element[] {
    return depts.flatMap((dept) => {
      const memberCount = (departmentMembersMap.get(dept.id) || []).length;
      const items: JSX.Element[] = [
        <View
          key={dept.id}
          className="flex items-center justify-between p-2 rounded bg-secondary"
          style={{ marginLeft: `${level * 16}px` }}
          onClick={() => setSelectedDeptId(dept.id)}
        >
          <View className="flex-1">
            <Text className="text-sm text-foreground">{dept.name}</Text>
            <Text className="text-xs text-muted-foreground ml-2">({memberCount}人)</Text>
          </View>
          <Text className="text-xs text-primary">查看成员 ›</Text>
        </View>,
      ];

      if (dept.children && dept.children.length > 0) {
        items.push(...renderDepartmentTreeForSelector(dept.children, level + 1));
      }

      return items;
    });
  }

  async function checkAdminRole() {
    if (!user) return;
    try {
      const admin = await checkUserRole(user.id, 'admin');
      setIsAdmin(admin);
    } catch (e) {
      console.error('检查管理员角色失败:', e);
    }
  }

  async function loadProfile() {
    if (!user) return;
    try {
      const data = await getProfile(user.id);
      setProfile(data);
      if (data) {
        setName(data.name || '');
        setPhone(data.phone || '');
      }
    } catch (e) {
      console.error('加载用户资料失败:', e);
    }
  }

  async function loadTotalHours() {
    if (!user) return;
    try {
      const hours = await getUserWorkHours(user.id);
      setTotalHours(hours);
    } catch (e) {
      console.error('加载总工时失败:', e);
    }
  }

  async function handleSaveProfile() {
    if (!user) return;
    const newName = name.trim();
    if (!newName) {
      Taro.showToast({ title: '请选择姓名', icon: 'none' });
      return;
    }

    setLoading(true);
    try {
      // 1. 检查姓名是否已被其他用户注册
      const allProfiles = await listProfiles();
      const existingUser = allProfiles.find(p => p.name === newName && p.id !== user.id);
      if (existingUser) {
        Taro.showToast({ title: `姓名"${newName}"已被其他用户注册，无法使用`, icon: 'none' });
        setLoading(false);
        return;
      }

      // 2. 检查组织架构中该姓名是否已被其他用户占用
      const takenByOther = await isMemberNameTakenByOther(newName, user.id);
      if (takenByOther) {
        Taro.showToast({ title: `姓名"${newName}"已被组织架构中其他成员占用，无法使用`, icon: 'none' });
        setLoading(false);
        return;
      }

      // 3. 更新用户资料
      await updateProfile(user.id, {
        name: newName,
        phone: phone.trim() || null,
      });

      // 4. 如果姓名有变化，尝试关联到组织架构
      const oldName = profile?.name;
      if (newName !== oldName && newName) {
        try {
          await linkUserToDepartment(newName, user.id);
          console.log(`用户 ${newName} 已关联到组织架构`);
        } catch (e) {
          // 关联失败不影响保存，只记录日志
          console.warn('关联组织架构失败:', e);
        }
      }

      Taro.showToast({ title: '保存成功', icon: 'success' });
      setEditing(false);
      await loadProfile();
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    Taro.showModal({
      title: '确认登出',
      content: '确定要退出登录吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await signOut();
            Taro.showToast({ title: '已登出', icon: 'success' });
          } catch (e) {
            Taro.showToast({ title: (e as Error).message, icon: 'none' });
          }
        }
      },
    });
  }

  // 未登录状态
  if (!authLoaded) {
    return (
      <View className="min-h-screen flex items-center justify-center">
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View className="min-h-screen bg-background px-4 py-10 flex flex-col items-center justify-center">
        <View className="i-lucide-user w-20 h-20 text-muted-foreground mb-6" />
        <Text className="text-lg text-foreground mb-8">请先登录</Text>
        <View
          className="bg-primary px-8 py-3 rounded-lg"
          onClick={() => redirectToLogin()}
        >
          <Text className="text-white font-medium">去登录</Text>
        </View>
      </View>
    );
  }

  const displayName = profile?.name || profile?.username || '微信用户';
  const avatarUrl = profile?.avatar_url;

  return (
    <ScrollView className="min-h-screen bg-background">
      {/* 头部信息 */}
      <View className="bg-card border-b border-border px-4 py-6">
        <View className="flex items-center gap-4">
          <View className="w-16 h-16 rounded-full bg-muted flex items-center justify-center overflow-hidden">
            {avatarUrl ? (
              <text className="text-xs text-muted-foreground">头像</text>
            ) : (
              <View className="i-lucide-user w-8 h-8 text-muted-foreground" />
            )}
          </View>
          <View className="flex-1">
            <Text className="text-xl font-bold text-foreground">{displayName}</Text>
            <Text className="text-sm text-muted-foreground mt-1">
              {profile?.username || profile?.openid ? '已登录' : ''}
            </Text>
          </View>
        </View>
      </View>

      {/* 统计信息 */}
      <View className="px-4 py-4">
        <View className="bg-card border border-border rounded-lg p-4">
          <Text className="text-sm text-muted-foreground block mb-2">我的总工时</Text>
          <Text className="text-3xl font-bold text-primary">{totalHours.toFixed(2)}</Text>
          <Text className="text-sm text-muted-foreground mt-1">小时</Text>
        </View>
      </View>

      {/* 个人信息编辑 */}
      <View className="px-4 pb-4">
        <View className="bg-card border border-border rounded-lg p-4">
          <View className="flex items-center justify-between mb-4">
            <Text className="text-lg font-semibold text-foreground">个人信息</Text>
            {!editing && (
              <View
                className="px-3 py-1 bg-primary-soft rounded-lg"
                onClick={() => setEditing(true)}
              >
                <Text className="text-sm text-primary">编辑</Text>
              </View>
            )}
          </View>

          {editing ? (
            <View className="space-y-4">
              <View>
                <Text className="text-sm text-muted-foreground block mb-2">姓名（从组织架构选择）</Text>
                {name ? (
                  <View className="bg-secondary border border-border rounded-lg p-3 flex items-center justify-between">
                    <Text className="text-foreground">{name}</Text>
                    <View
                      className="i-lucide-x w-5 h-5 text-destructive"
                      onClick={() => setName('')}
                    />
                  </View>
                ) : (
                  <View
                    className="bg-secondary border border-border rounded-lg p-3"
                    onClick={() => setShowOrgSelector(true)}
                  >
                    <Text className="text-muted-foreground">点击从组织架构选择</Text>
                  </View>
                )}

                {/* 姓名选择器 */}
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
                                name === member.member_name ? 'bg-primary-soft' : 'bg-secondary'
                              }`}
                              onClick={() => handleSelectName(member.member_name)}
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
                        {renderDepartmentTreeForSelector(departments, 0)}
                      </View>
                    )}
                  </View>
                )}
              </View>

              <View>
                <Text className="text-sm text-muted-foreground block mb-2">手机号</Text>
                <View className="bg-secondary border border-border rounded-lg p-3">
                  <input
                    className="w-full bg-transparent text-foreground"
                    type="number"
                    placeholder="请输入手机号"
                    value={phone}
                    onInput={(e: any) => setPhone(e.detail.value)}
                  />
                </View>
              </View>

              <View className="flex gap-3 mt-4">
                <View
                  className={`flex-1 py-3 rounded-lg flex items-center justify-center ${
                    loading ? 'bg-muted' : 'bg-primary'
                  }`}
                  onClick={!loading ? handleSaveProfile : undefined}
                >
                  <Text className="text-white font-medium text-sm">
                    {loading ? '保存中...' : '保存'}
                  </Text>
                </View>
                <View
                  className="flex-1 py-3 rounded-lg bg-secondary flex items-center justify-center"
                  onClick={() => {
                    setEditing(false);
                    setName(profile?.name || '');
                    setPhone(profile?.phone || '');
                  }}
                >
                  <Text className="text-foreground font-medium text-sm">取消</Text>
                </View>
              </View>
            </View>
          ) : (
            <View className="space-y-3">
              <View>
                <Text className="text-sm text-muted-foreground">姓名</Text>
                <Text className="text-foreground mt-1">
                  {profile?.name || '未设置'}
                </Text>
              </View>
              <View>
                <Text className="text-sm text-muted-foreground">手机号</Text>
                <Text className="text-foreground mt-1">
                  {profile?.phone || '未设置'}
                </Text>
              </View>
            </View>
          )}
        </View>
      </View>

      {/* 管理员功能 */}
      {isAdmin && (
        <View className="px-4 pb-4">
          <View className="bg-card border border-border rounded-lg p-4">
            <Text className="text-lg font-semibold text-foreground block mb-3">管理员功能</Text>
            <View
              className="py-3 bg-primary-soft rounded-lg flex items-center justify-center"
              onClick={() => Taro.navigateTo({ url: '/pages/org-structure/index' })}
            >
              <Text className="text-primary font-medium">组织架构管理</Text>
            </View>
          </View>
        </View>
      )}

      {/* 登出按钮 */}
      <View className="px-4 pb-6">
        <View
          className="bg-destructive rounded-lg py-3 flex items-center justify-center"
          onClick={handleSignOut}
        >
          <text style={{ color: '#ffffff', fontWeight: '500' }}>退出登录</text>
        </View>
      </View>
    </ScrollView>
  );
}
