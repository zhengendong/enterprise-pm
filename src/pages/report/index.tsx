import { useEffect, useState } from 'react';
import Taro, { useLoad, useDidShow } from '@tarojs/taro';
import { View, Text, ScrollView, Picker } from '@tarojs/components';
import { listProjects } from '@/api/projects';
import type { Project } from '@/api/projects';
import { listWorkLogsByProject, getProjectWorkHours } from '@/api/work-logs';
import type { WorkLog } from '@/api/work-logs';
import { getProfile } from '@/api/profiles';
import type { Profile } from '@/api/profiles';
import { getProjectMembers } from '@/api/project-members';
import type { ProjectMember } from '@/api/project-members';

interface ProjectReport {
  project: Project;
  manager: Profile | null;
  totalHours: number;
  workLogs: WorkLog[];
  memberCount: number;
}

export default function ReportPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectIndex, setProjectIndex] = useState(0);
  const [reportData, setReportData] = useState<ProjectReport | null>(null);
  const [loading, setLoading] = useState(false);

  useLoad(async () => {
    await loadProjects();
  });

  useDidShow(() => {
    if (projects.length > 0) {
      loadReportData(projects[projectIndex].id);
    }
  });

  async function loadProjects() {
    try {
      const data = await listProjects();
      setProjects(data);
      if (data.length > 0) {
        await loadReportData(data[0].id);
      }
    } catch (e) {
      console.error('加载项目列表失败:', e);
    }
  }

  async function loadReportData(projectId: string) {
    setLoading(true);
    try {
      const project = projects.find((p) => p.id === projectId);
      if (!project) return;

      const [totalHours, workLogs, members] = await Promise.all([
        getProjectWorkHours(projectId),
        listWorkLogsByProject(projectId),
        getProjectMembers(projectId),
      ]);

      let manager: Profile | null = null;
      if (project.manager_id) {
        try {
          manager = await getProfile(project.manager_id);
        } catch (e) {
          console.error('加载负责人信息失败:', e);
        }
      }

      setReportData({
        project,
        manager,
        totalHours,
        workLogs,
        memberCount: members.length,
      });
    } catch (e) {
      console.error('加载报表数据失败:', e);
    } finally {
      setLoading(false);
    }
  }

  function handleProjectChange(e: any) {
    const index = e.detail.value;
    setProjectIndex(index);
    if (projects[index]) {
      loadReportData(projects[index].id);
    }
  }

  // 按用户汇总工时
  function getUserWorkSummary() {
    if (!reportData) return [];
    const userMap = new Map<string, { userId: string; hours: number; logs: WorkLog[] }>();

    reportData.workLogs.forEach((log) => {
      const existing = userMap.get(log.user_id);
      if (existing) {
        existing.hours += Number(log.hours);
        existing.logs.push(log);
      } else {
        userMap.set(log.user_id, {
          userId: log.user_id,
          hours: Number(log.hours),
          logs: [log],
        });
      }
    });

    return Array.from(userMap.values()).sort((a, b) => b.hours - a.hours);
  }

  const projectNames = projects.map((p) => p.name);
  const userSummary = getUserWorkSummary();

  return (
    <ScrollView className="min-h-screen bg-background px-4 py-4">
      <Text className="text-xl font-bold text-foreground block mb-4">工时统计报表</Text>

      <View className="mb-4">
        <Text className="text-sm text-muted-foreground block mb-2">选择项目</Text>
        {projects.length === 0 ? (
          <View className="bg-muted rounded-lg p-3">
            <Text className="text-muted-foreground">暂无项目</Text>
          </View>
        ) : (
          <Picker
            mode="selector"
            range={projectNames}
            value={projectIndex}
            onChange={handleProjectChange}
          >
            <View className="bg-card border border-border rounded-lg p-3">
              <Text className="text-foreground">{projectNames[projectIndex]}</Text>
            </View>
          </Picker>
        )}
      </View>

      {loading ? (
        <View className="flex items-center justify-center py-10">
          <Text className="text-muted-foreground">加载中...</Text>
        </View>
      ) : reportData ? (
        <View className="space-y-4">
          {/* 项目基本信息 */}
          <View className="bg-card border border-border rounded-lg p-4">
            <Text className="text-lg font-semibold text-foreground block mb-3">
              {reportData.project.name}
            </Text>

            <View className="space-y-2">
              {reportData.manager && (
                <View>
                  <Text className="text-sm text-muted-foreground">项目负责人：</Text>
                  <Text className="text-sm text-foreground block mt-1">
                    {reportData.manager.name || reportData.manager.username || '未知'}
                  </Text>
                </View>
              )}

              <View>
                <Text className="text-sm text-muted-foreground">总投入工时：</Text>
                <Text className="text-lg text-primary font-bold block mt-1">
                  {reportData.totalHours.toFixed(2)} 小时
                </Text>
              </View>

              <View>
                <Text className="text-sm text-muted-foreground">参与人数：</Text>
                <Text className="text-sm text-foreground block mt-1">
                  {reportData.memberCount} 人
                </Text>
              </View>
            </View>
          </View>

          {/* 成员工时汇总 */}
          <View>
            <Text className="text-lg font-semibold text-foreground block mb-3">
              成员工时汇总
            </Text>

            {userSummary.length === 0 ? (
              <View className="bg-card border border-border rounded-lg p-4 text-center">
                <Text className="text-muted-foreground">暂无工时记录</Text>
              </View>
            ) : (
              <View className="space-y-2">
                {userSummary.map((item, index) => (
                  <UserWorkItem key={item.userId} item={item} rank={index + 1} />
                ))}
              </View>
            )}
          </View>

          {/* 详细工时记录 */}
          <View>
            <Text className="text-lg font-semibold text-foreground block mb-3">
              详细工时记录
            </Text>

            {reportData.workLogs.length === 0 ? (
              <View className="bg-card border border-border rounded-lg p-4 text-center">
                <Text className="text-muted-foreground">暂无工时记录</Text>
              </View>
            ) : (
              <View className="space-y-2">
                {reportData.workLogs.slice(0, 20).map((log) => (
                  <WorkLogItem key={log.id} log={log} />
                ))}
              </View>
            )}
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

function UserWorkItem({ item, rank }: { item: { userId: string; hours: number; logs: WorkLog[] }; rank: number }) {
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    getProfile(item.userId)
      .then(setProfile)
      .catch(console.error);
  }, [item.userId]);

  return (
    <View className="bg-card border border-border rounded-lg p-3">
      <View className="flex items-center justify-between">
        <View className="flex items-center gap-2">
          <View className="w-6 h-6 rounded-full bg-primary flex items-center justify-center">
            <Text className="text-xs text-white font-bold">{rank}</Text>
          </View>
          <Text className="text-sm font-medium text-foreground">
            {profile?.name || profile?.username || '未知用户'}
          </Text>
        </View>
        <Text className="text-sm text-primary font-semibold">
          {item.hours.toFixed(2)} 小时
        </Text>
      </View>
      <Text className="text-xs text-muted-foreground mt-1 block">
        共 {item.logs.length} 条记录
      </Text>
    </View>
  );
}

function WorkLogItem({ log }: { log: WorkLog }) {
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    getProfile(log.user_id)
      .then(setProfile)
      .catch(console.error);
  }, [log.user_id]);

  return (
    <View className="bg-card border border-border rounded-lg p-3">
      <View className="flex items-center justify-between mb-1">
        <Text className="text-sm font-medium text-foreground">
          {profile?.name || profile?.username || '未知用户'}
        </Text>
        <Text className="text-sm text-primary font-semibold">
          {Number(log.hours).toFixed(2)} 小时
        </Text>
      </View>
      <View className="flex items-center justify-between">
        <Text className="text-xs text-muted-foreground">{log.work_date}</Text>
        {log.description && (
          <Text className="text-xs text-muted-foreground truncate max-w-[200px]">
            {log.description}
          </Text>
        )}
      </View>
    </View>
  );
}
