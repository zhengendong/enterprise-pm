import { useEffect, useState } from 'react';
import Taro, { useLoad, useDidShow } from '@tarojs/taro';
import { View, Text, ScrollView } from '@tarojs/components';
import { useAuthStore } from '@/store/auth-store';
import { useProjectsStore } from '@/store/projects-store';
import type { Project } from '@/api/projects';
import { checkUserRole } from '@/api/user-roles';

const statusMap: Record<string, string> = {
  active: '进行中',
  completed: '已完成',
  paused: '已暂停',
  cancelled: '已取消',
};

const statusColorMap: Record<string, string> = {
  active: 'text-green-600',
  completed: 'text-blue-600',
  paused: 'text-yellow-600',
  cancelled: 'text-red-600',
};

export default function ProjectsPage() {
  const { user, loaded: authLoaded } = useAuthStore();
  const { items, loading, fetch } = useProjectsStore();
  const [isAdmin, setIsAdmin] = useState(false);

  useLoad(() => {
    console.log('项目列表页加载');
  });

  useDidShow(() => {
    if (authLoaded) {
      fetch();
    }
  });

  useEffect(() => {
    if (authLoaded && user) {
      checkAdminRole();
    }
  }, [authLoaded, user]);

  async function checkAdminRole() {
    console.log('[ProjectsPage] 开始检查管理员权限, user:', user?.id);
    try {
      const isAdmin = await checkUserRole(user.id, 'admin');
      console.log('[ProjectsPage] 管理员权限检查结果:', isAdmin);
      setIsAdmin(isAdmin);
    } catch (e) {
      console.error('[ProjectsPage] 检查管理员权限失败:', e);
      setIsAdmin(false);
    }
  }

  function handleAddProject() {
    if (!isAdmin) {
      Taro.showToast({ title: '仅管理员可创建项目', icon: 'none' });
      return;
    }
    Taro.navigateTo({ url: '/pages/projects/create' });
  }

  function handleViewDetail(project: Project) {
    Taro.navigateTo({ url: `/pages/projects/detail?id=${project.id}` });
  }

  if (!authLoaded) {
    return (
      <View className="min-h-screen flex items-center justify-center">
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  return (
    <View className="min-h-screen bg-background">
      <ScrollView className="h-full py-6">
        <View className="px-4 flex items-center justify-end mb-5">
          {isAdmin && (
            <View
              className="bg-primary px-5 py-2.5 rounded-lg shadow-sm"
              onClick={handleAddProject}
            >
              <Text className="text-white text-sm font-medium">+ 新建项目</Text>
            </View>
          )}
        </View>

        {loading && items.length === 0 ? (
          <View className="px-4 py-10 flex items-center justify-center">
            <Text className="text-muted-foreground">加载中...</Text>
          </View>
        ) : items.length === 0 ? (
          <View className="px-4 py-20 flex flex-col items-center justify-center">
            <View className="i-lucide-folder-open w-16 h-16 text-muted-foreground mb-4" />
            <Text className="text-muted-foreground">暂无项目</Text>
          </View>
        ) : (
          <View className="px-4 space-y-3">
            {items.map((project) => (
              <View
                key={project.id}
                className="bg-card border border-border rounded-xl p-5 shadow-sm"
                onClick={() => handleViewDetail(project)}
              >
                <View className="flex items-start justify-between mb-3">
                  <Text className="text-lg font-semibold text-foreground flex-1 pr-2">
                    {project.name}
                  </Text>
                  <Text
                    className={`text-xs shrink-0 ${statusColorMap[project.status] || 'text-muted-foreground'}`}
                  >
                    {statusMap[project.status] || project.status}
                  </Text>
                </View>
                {project.customer_name && (
                  <Text className="text-sm text-muted-foreground block mb-1">
                    客户：{project.customer_name}
                  </Text>
                )}
                {project.budget && (
                  <Text className="text-sm text-muted-foreground block">
                    预算：¥{Number(project.budget).toFixed(2)}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
