import { useEffect, useState } from 'react';
import Taro, { useLoad } from '@tarojs/taro';
import { View, Text, ScrollView } from '@tarojs/components';
import { getProject, deleteProject } from '@/api/projects';
import type { Project } from '@/api/projects';
import { listWorkLogsByProject } from '@/api/work-logs';
import type { WorkLog } from '@/api/work-logs';
import { getProjectMembers } from '@/api/project-members';
import type { ProjectMember } from '@/api/project-members';
import { listProfiles } from '@/api/profiles';
import type { Profile } from '@/api/profiles';
import { useAuthStore } from '@/store/auth-store';
import { checkUserRole } from '@/api/user-roles';

const statusMap: Record<string, string> = {
  active: '进行中',
  completed: '已完成',
  paused: '已暂停',
  cancelled: '已取消',
};

export default function ProjectDetailPage() {
  const { user } = useAuthStore();
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [workLogs, setWorkLogs] = useState<WorkLog[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useLoad(async (options) => {
    const id = options.id as string;
    if (!id) {
      Taro.showToast({ title: '项目ID不存在', icon: 'none' });
      return;
    }

    // 检查管理员权限
    if (user) {
      try {
        const admin = await checkUserRole(user.id, 'admin');
        setIsAdmin(admin);
      } catch (e) {
        console.error('检查权限失败:', e);
      }
    }

    await loadData(id);
  });

  async function loadData(projectId: string) {
    setLoading(true);
    try {
      const [projectData, logsData, membersData, profilesData] = await Promise.all([
        getProject(projectId),
        listWorkLogsByProject(projectId),
        getProjectMembers(projectId),
        listProfiles(),
      ]);

      setProject(projectData);
      setWorkLogs(logsData);
      setMembers(membersData);
      setProfiles(profilesData);
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      setLoading(false);
    }
  }

  // 删除项目（仅管理员）
  async function handleDeleteProject() {
    if (!project || !isAdmin) return;

    Taro.showModal({
      title: '确认删除',
      content: '删除项目会同时删除相关的工时记录，确定要删除吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await deleteProject(project.id);
            Taro.showToast({ title: '删除成功', icon: 'success' });
            setTimeout(() => {
              Taro.navigateBack();
            }, 1500);
          } catch (e) {
            Taro.showToast({ title: (e as Error).message, icon: 'none' });
          }
        }
      },
    });
  }

  if (loading) {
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

  // 计算总投入工时 + 按成员汇总
  const totalHours = workLogs.reduce((sum, log) => sum + Number(log.hours), 0);
  const participantIds = new Set(workLogs.filter(l => l.user_id).map(l => l.user_id));
  // 姓名匹配：优先 profiles（name || username），再兜底 project_members
  const userIdToName = new Map<string, string>();
  profiles.forEach(p => {
    if (p.id) {
      userIdToName.set(p.id, p.name || p.username || '');
    }
  });
  members.forEach(m => {
    if (m.user_id && m.member_name && !userIdToName.has(m.user_id)) {
      userIdToName.set(m.user_id, m.member_name);
    }
  });
  const hoursByUser = new Map<string, number>();
  workLogs.forEach(log => {
    if (log.user_id) {
      hoursByUser.set(log.user_id, (hoursByUser.get(log.user_id) || 0) + Number(log.hours));
    }
  });
  const memberHoursSorted = Array.from(hoursByUser.entries())
    .map(([userId, hours]) => ({ userId, name: userIdToName.get(userId) || '未设置姓名', hours }))
    .sort((a, b) => b.hours - a.hours);

  return (
    <ScrollView className="min-h-screen bg-background py-4">
      <View className="px-4">
        <View className="bg-card border border-border rounded-lg p-4 mb-4">
          <View className="flex items-start justify-between mb-3">
            <Text className="text-xl font-bold text-foreground flex-1 pr-2">
              {project.name}
            </Text>
            {isAdmin && (
              <View className="flex gap-2 shrink-0">
                <View
                  className="px-3 py-1 bg-primary rounded"
                  onClick={() => Taro.navigateTo({ url: `/pages/projects/edit?id=${project.id}` })}
                >
                  <Text className="text-white text-sm">编辑</Text>
                </View>
                <View
                  className="px-3 py-1 bg-destructive rounded"
                  onClick={handleDeleteProject}
                >
                  <Text className="text-white text-sm">删除</Text>
                </View>
              </View>
            )}
          </View>

          <View className="space-y-2">
            {project.description && (
              <View>
                <Text className="text-sm text-muted-foreground">项目描述：</Text>
                <Text className="text-sm text-foreground block mt-1">{project.description}</Text>
              </View>
            )}

            {project.customer_name && (
              <View>
                <Text className="text-sm text-muted-foreground">客户名称：</Text>
                <Text className="text-sm text-foreground block mt-1">{project.customer_name}</Text>
              </View>
            )}

            {/* 显示负责人（从 members 中查找 role='manager' 的成员） */}
            {members.find(m => m.role === 'manager') && (
              <View>
                <Text className="text-sm text-muted-foreground">项目负责人：</Text>
                <Text className="text-sm text-foreground block mt-1">
                  {members.find(m => m.role === 'manager')?.member_name || '未知'}
                </Text>
              </View>
            )}

            {project.budget && (
              <View>
                <Text className="text-sm text-muted-foreground">项目预算：</Text>
                <Text className="text-sm text-foreground block mt-1">
                  ¥{Number(project.budget).toFixed(2)}
                </Text>
              </View>
            )}

            <View>
              <Text className="text-sm text-muted-foreground">项目状态：</Text>
              <Text className="text-sm text-foreground block mt-1">
                {statusMap[project.status] || project.status}
              </Text>
            </View>

            {/* 项目成员 */}
            <View>
              <Text className="text-sm text-muted-foreground block mb-2">项目成员（{members.length}人）：</Text>
              {members.length === 0 ? (
                <Text className="text-xs text-muted-foreground">暂无成员</Text>
              ) : (
                <View className="space-y-1 mt-1">
                  {members.map((member) => {
                    const name = member.member_name || '未知';
                    const roleLabel = member.role === 'manager' ? '（负责人）' : '';
                    return (
                      <Text key={member.id} className="text-xs text-foreground block">
                        • {name}{roleLabel}
                      </Text>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
        </View>

        {/* 投入成本 */}
        <View className="bg-card border border-border rounded-lg p-4 mb-4">
          <Text className="text-sm text-muted-foreground block mb-2">总投入工时</Text>
          <View className="flex items-baseline gap-2 mb-3">
            <Text className="text-3xl font-bold text-primary">{totalHours.toFixed(2)}</Text>
            <Text className="text-sm text-muted-foreground">小时</Text>
          </View>
          <View className="flex gap-4 mb-3">
            <Text className="text-xs text-muted-foreground">工时记录 {workLogs.length} 条</Text>
            <Text className="text-xs text-muted-foreground">参与 {participantIds.size} 人</Text>
          </View>

          {/* 成员投入明细 */}
          {memberHoursSorted.length > 0 && (
            <View>
              <Text className="text-sm text-muted-foreground block mb-2">成员投入明细</Text>
              <View className="space-y-2">
                {memberHoursSorted.map(item => (
                  <View key={item.userId} className="flex items-center justify-between">
                    <Text className="text-sm text-foreground">{item.name}</Text>
                    <Text className="text-sm text-primary font-medium">
                      {item.hours.toFixed(2)} 小时
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
