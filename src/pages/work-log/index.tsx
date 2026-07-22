import { useEffect, useState } from 'react';
import Taro, { useLoad, useDidShow } from '@tarojs/taro';
import { View, Text, ScrollView, Picker, Input } from '@tarojs/components';
import { useAuthStore } from '@/store/auth-store';
import { listProjects } from '@/api/projects';
import type { Project } from '@/api/projects';
import { createWorkLog, listWorkLogs, updateWorkLog, deleteWorkLog } from '@/api/work-logs';
import type { WorkLog } from '@/api/work-logs';
import { getUserProjectsByName } from '@/api/project-members';
import { getProfile } from '@/api/profiles';

interface ProjectHoursInput {
  projectId: string;
  projectName: string;
  hours: string;
  description: string;
}

export default function WorkLogPage() {
  const { user, loaded: authLoaded } = useAuthStore();
  const [projects, setProjects] = useState<Project[]>([]);
  const [workDate, setWorkDate] = useState('');
  const [projectInputs, setProjectInputs] = useState<ProjectHoursInput[]>([]);
  const [myWorkLogs, setMyWorkLogs] = useState<WorkLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingLog, setEditingLog] = useState<WorkLog | null>(null);
  const [editHours, setEditHours] = useState('');
  const [editDescription, setEditDescription] = useState('');

  useLoad(async () => {
    if (!authLoaded) return;
    await loadProjects();
    await loadMyWorkLogs();
    // 设置默认日期为今天
    const today = new Date();
    const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    setWorkDate(dateStr);
  });

  useDidShow(() => {
    if (authLoaded && user) {
      loadMyWorkLogs();
    }
  });

  async function loadProjects() {
    if (!user) return;
    try {
      // 获取用户资料中的姓名
      const profile = await getProfile(user.id);
      const userName = profile?.name;

      if (!userName) {
        console.warn('用户未设置姓名，无法匹配项目');
        setProjects([]);
        setProjectInputs([]);
        return;
      }

      // 根据姓名从 project_members 表查询参与的项目 ID
      const userProjectIds = await getUserProjectsByName(userName);

      // 获取所有项目后过滤
      const allProjects = await listProjects();
      const userProjects = allProjects.filter(p => userProjectIds.includes(p.id));

      setProjects(userProjects);
      // 初始化每个项目的输入状态
      setProjectInputs(
        userProjects.map((p) => ({
          projectId: p.id,
          projectName: p.name,
          hours: '',
          description: '',
        }))
      );
    } catch (e) {
      console.error('加载项目列表失败:', e);
    }
  }

  async function loadMyWorkLogs() {
    if (!user) return;
    try {
      const logs = await listWorkLogs(user.id);
      setMyWorkLogs(logs);
    } catch (e) {
      console.error('加载工时记录失败:', e);
    }
  }

  function updateProjectInput(index: number, field: keyof ProjectHoursInput, value: string) {
    setProjectInputs((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  // 开始编辑工时记录
  function handleEditLog(log: WorkLog) {
    setEditingLog(log);
    setEditHours(String(log.hours));
    setEditDescription(log.description || '');
  }

  // 保存编辑的工时记录
  async function handleSaveEdit() {
    if (!editingLog) return;

    const hours = parseFloat(editHours);
    if (!hours || hours <= 0 || hours > 24) {
      Taro.showToast({ title: '请输入有效的工时（0-24小时）', icon: 'none' });
      return;
    }

    setLoading(true);
    try {
      await updateWorkLog(editingLog.id, {
        hours,
        description: editDescription.trim() || null,
      });
      Taro.showToast({ title: '修改成功', icon: 'success' });
      setEditingLog(null);
      await loadMyWorkLogs();
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      setLoading(false);
    }
  }

  // 取消编辑
  function handleCancelEdit() {
    setEditingLog(null);
    setEditHours('');
    setEditDescription('');
  }

  // 删除工时记录
  async function handleDeleteLog(logId: string) {
    Taro.showModal({
      title: '确认删除',
      content: '确定要删除这条工时记录吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await deleteWorkLog(logId);
            Taro.showToast({ title: '删除成功', icon: 'success' });
            await loadMyWorkLogs();
          } catch (e) {
            Taro.showToast({ title: (e as Error).message, icon: 'none' });
          }
        }
      },
    });
  }

  async function handleSubmit() {
    if (!user) {
      Taro.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    if (!workDate) {
      Taro.showToast({ title: '请选择工作日期', icon: 'none' });
      return;
    }

    // 过滤出有填写工时的项目
    const validInputs = projectInputs.filter(
      (item) => item.hours && parseFloat(item.hours) > 0 && parseFloat(item.hours) <= 24
    );

    if (validInputs.length === 0) {
      Taro.showToast({ title: '请至少填写一个项目的工时', icon: 'none' });
      return;
    }

    setLoading(true);
    try {
      // 批量提交所有有效工时
      const promises = validInputs.map((item) =>
        createWorkLog({
          project_id: item.projectId,
          user_id: user.id,
          work_date: workDate,
          hours: parseFloat(item.hours),
          description: item.description.trim() || null,
        })
      );

      await Promise.all(promises);

      Taro.showToast({ title: `成功登记 ${validInputs.length} 个项目工时`, icon: 'success' });

      // 清空所有输入
      setProjectInputs((prev) =>
        prev.map((item) => ({ ...item, hours: '', description: '' }))
      );

      await loadMyWorkLogs();
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      setLoading(false);
    }
  }

  if (!authLoaded) {
    return (
      <View className="min-h-screen flex items-center justify-center">
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View className="min-h-screen flex items-center justify-center">
        <Text className="text-muted-foreground">请先登录</Text>
      </View>
    );
  }

  return (
    <ScrollView className="min-h-screen bg-background px-4 py-4">
      <Text className="text-xl font-bold text-foreground block mb-4">工时登记</Text>

      {/* 统一日期选择 */}
      <View className="bg-card border border-border rounded-lg p-4 mb-4">
        <Text className="text-sm text-muted-foreground block mb-2">工作日期 *</Text>
        <Picker
          mode="date"
          value={workDate}
          onChange={(e) => setWorkDate(e.detail.value)}
        >
          <View className="bg-secondary border border-border rounded-lg p-3">
            <Text className="text-foreground">{workDate || '请选择日期'}</Text>
          </View>
        </Picker>
      </View>

      {/* 多项目工时录入 */}
      <View className="bg-card border border-border rounded-lg p-4 mb-4">
        <Text className="text-lg font-semibold text-foreground block mb-4">填写各项目工时</Text>

        {projects.length === 0 ? (
          <View className="bg-muted rounded-lg p-3 text-center">
            <Text className="text-muted-foreground">暂无项目，请联系管理员创建</Text>
          </View>
        ) : (
          <View className="space-y-4">
            {projectInputs.map((item, index) => (
              <View key={item.projectId} className="border-b border-border pb-4 last:border-b-0 last:pb-0">
                <Text className="text-sm font-medium text-foreground block mb-3">
                  {item.projectName}
                </Text>

                <View className="flex gap-3">
                  <View className="flex-1">
                    <Text className="text-xs text-muted-foreground block mb-1">工时（小时）*</Text>
                    <View className="bg-secondary border border-border rounded-lg p-2">
                      <Input
                        className="w-full bg-transparent text-foreground text-sm"
                        type="digit"
                        placeholder="0"
                        value={item.hours}
                        onInput={(e) => updateProjectInput(index, 'hours', e.detail.value)}
                      />
                    </View>
                  </View>

                  <View className="flex-[2]">
                    <Text className="text-xs text-muted-foreground block mb-1">工作内容</Text>
                    <View className="bg-secondary border border-border rounded-lg p-2">
                      <Input
                        className="w-full bg-transparent text-foreground text-sm"
                        placeholder="可选"
                        value={item.description}
                        onInput={(e) => updateProjectInput(index, 'description', e.detail.value)}
                      />
                    </View>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

        <View
          className={`mt-6 py-3 rounded-lg flex items-center justify-center ${
            loading || projects.length === 0 ? 'bg-muted' : 'bg-primary'
          }`}
          onClick={!loading && projects.length > 0 ? handleSubmit : undefined}
        >
          <Text className="text-white font-medium">
            {loading ? '提交中...' : '提交登记'}
          </Text>
        </View>
      </View>

      {/* 我的工时记录 */}
      <View className="mb-3">
        <Text className="text-lg font-semibold text-foreground">我的工时记录</Text>
      </View>

      {myWorkLogs.length === 0 ? (
        <View className="bg-card border border-border rounded-lg p-4 text-center">
          <Text className="text-muted-foreground">暂无工时记录</Text>
        </View>
      ) : editingLog ? (
        // 编辑模式
        <View className="bg-card border border-border rounded-lg p-4 mb-4">
          <Text className="text-sm font-medium text-foreground block mb-3">
            编辑工时记录
          </Text>
          <View className="space-y-3">
            <View>
              <Text className="text-xs text-muted-foreground block mb-1">项目</Text>
              <Text className="text-sm text-foreground">
                {projects.find(p => p.id === editingLog.project_id)?.name || '未知项目'}
              </Text>
            </View>
            <View>
              <Text className="text-xs text-muted-foreground block mb-1">日期</Text>
              <Text className="text-sm text-foreground">{editingLog.work_date}</Text>
            </View>
            <View>
              <Text className="text-xs text-muted-foreground block mb-1">工时（小时）*</Text>
              <View className="bg-secondary border border-border rounded-lg p-2">
                <Input
                  className="w-full bg-transparent text-foreground text-sm"
                  type="digit"
                  value={editHours}
                  onInput={(e) => setEditHours(e.detail.value)}
                />
              </View>
            </View>
            <View>
              <Text className="text-xs text-muted-foreground block mb-1">工作内容</Text>
              <View className="bg-secondary border border-border rounded-lg p-2">
                <Input
                  className="w-full bg-transparent text-foreground text-sm"
                  value={editDescription}
                  onInput={(e) => setEditDescription(e.detail.value)}
                />
              </View>
            </View>
            <View className="flex gap-3 mt-4">
              <View
                className={`flex-1 py-2 rounded-lg flex items-center justify-center ${
                  loading ? 'bg-muted' : 'bg-primary'
                }`}
                onClick={!loading ? handleSaveEdit : undefined}
              >
                <Text className="text-white text-sm">
                  {loading ? '保存中...' : '保存'}
                </Text>
              </View>
              <View
                className="flex-1 py-2 rounded-lg bg-secondary flex items-center justify-center"
                onClick={handleCancelEdit}
              >
                <Text className="text-foreground text-sm">取消</Text>
              </View>
            </View>
          </View>
        </View>
      ) : (
        <View className="space-y-2">
          {myWorkLogs.slice(0, 10).map((log) => {
            const project = projects.find((p) => p.id === log.project_id);
            return (
              <View key={log.id} className="bg-card border border-border rounded-lg p-3">
                <View className="flex items-center justify-between mb-1">
                  <Text className="text-sm font-medium text-foreground flex-1">
                    {project?.name || '未知项目'}
                  </Text>
                  <Text className="text-sm text-primary font-semibold mr-2">
                    {Number(log.hours).toFixed(2)} 小时
                  </Text>
                  <View className="flex gap-2">
                    <View
                      className="px-2 py-1 bg-primary rounded"
                      onClick={() => handleEditLog(log)}
                    >
                      <text style={{ color: '#ffffff', fontSize: '12px' }}>编辑</text>
                    </View>
                    <View
                      className="px-2 py-1 bg-destructive rounded"
                      onClick={() => handleDeleteLog(log.id)}
                    >
                      <text style={{ color: '#ffffff', fontSize: '12px' }}>删除</text>
                    </View>
                  </View>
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
          })}
        </View>
      )}
    </ScrollView>
  );
}
