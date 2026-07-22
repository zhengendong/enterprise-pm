export default defineAppConfig({
  pages: [
    'pages/projects/index',
    'pages/projects/detail',
    'pages/projects/create',
    'pages/projects/edit',
    'pages/work-log/index',
    'pages/report/index',
    'pages/profile/index',
    'pages/org-structure/index',
    'pages/login/index'
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#fff',
    navigationBarTitleText: '工时管理',
    navigationBarTextStyle: 'black'
  },
  tabBar: {
    color: '#999999',
    selectedColor: '#1890ff',
    backgroundColor: '#ffffff',
    list: [
      {
        pagePath: 'pages/projects/index',
        text: '项目',
        iconPath: './assets/tabbar/folder-open.png',
        selectedIconPath: './assets/tabbar/folder-open-active.png',
      },
      {
        pagePath: 'pages/work-log/index',
        text: '工时',
        iconPath: './assets/tabbar/clock.png',
        selectedIconPath: './assets/tabbar/clock-active.png',
      },
      {
        pagePath: 'pages/report/index',
        text: '统计',
        iconPath: './assets/tabbar/chart-bar.png',
        selectedIconPath: './assets/tabbar/chart-bar-active.png',
      },
      {
        pagePath: 'pages/profile/index',
        text: '我的',
        iconPath: './assets/tabbar/user.png',
        selectedIconPath: './assets/tabbar/user-active.png',
      },
    ],
  },
});
