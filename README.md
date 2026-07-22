# 企业项目与工时管理小程序

基于 Taro 4 的跨端小程序（微信小程序 + H5），用于企业项目管理与工时登记、统计。后端使用自建 Supabase（Postgres + Auth + Deno Edge Function），已脱离 meoo 平台独立运行。

## 技术栈

- **框架**：Taro 4.2 + React 18 + TypeScript 5.4
- **构建**：Vite
- **样式**：Tailwind CSS v4 + weapp-tailwindcss（小程序适配）
- **状态管理**：zustand 5
- **后端**：自建 Supabase（PostgreSQL + Auth + Edge Functions）
  - 项目地址：`https://zicgagtsmuxfajhrjftn.supabase.co`
  - 微信登录云函数：`wx-mp-login`（Deno）

## 目录结构

```
.
├── src/                  # 前端源码
│   ├── pages/            # 页面（profile / projects / work-log / report / org-structure）
│   ├── api/              # Supabase API 封装
│   ├── store/            # zustand 状态
│   ├── supabase/         # Supabase 客户端
│   └── app.css           # 全局样式 + 自定义工具类
├── functions/
│   └── wx-mp-login/       # 微信小程序登录云函数（Deno）
├── supabase/             # 数据库 schema
├── config/               # Taro 构建配置
└── project.config.json   # 微信小程序项目配置
```

## 本地开发

> ⚠️ 本项目环境特殊：managed node 下 `corepack pnpm` 不可用，请使用已安装的 `pnpm.cjs` 并指定 store 目录。

```bash
# 安装依赖（首次或 node_modules 损坏时）
node C:/Users/52713/.workbuddy/binaries/node/workspace/node_modules/pnpm/bin/pnpm.cjs install --store-dir D:/pns

# H5 开发调试
node .../pnpm.cjs dev:web --store-dir D:/pns

# 微信小程序开发构建
node .../pnpm.cjs dev:weapp --store-dir D:/pns

# 生产构建（微信小程序）
node .../pnpm.cjs build:weapp --store-dir D:/pns

# 代码校验
node .../pnpm.cjs run validate --store-dir D:/pns
```

构建产物输出到 `dist/`，用微信开发者工具导入 `dist/` 目录即可预览。

## 微信小程序调试要点

1. **域名校验**：`project.config.json` 中 `urlCheck` 已设为 `false`（开发者工具不校验合法域名）。正式发布前需前往微信公众平台 → 开发设置 → 服务器域名 → request 合法域名 添加 `https://zicgagtsmuxfajhrjftn.supabase.co`。
2. **AppID**：当前为 `touristappid`（游客模式），仅支持模拟器/开发预览。正式发布前需改为真实 AppID `wxd520ef91d1adf896`，并在微信公众平台绑定对应账号。
3. **重新编译**：修改源码后必须重新 `build:weapp` 并在开发者工具点「重新编译」。

## 后端说明

- **数据库**：schema 见 `supabase/schema.sql`，包含 profiles / user_roles / projects / project_members / work_logs / departments / department_members 等表，RLS 策略已配置。
- **微信登录**：`functions/wx-mp-login` 通过微信 `wx.login` 的 code 换取 openid，自动建用户并确认邮箱。部署命令：
  ```bash
  supabase functions deploy wx-mp-login --project-ref zicgagtsmuxfajhrjftn
  ```
  需在 Supabase 后台设置 secrets：`WX_APP_ID`、`WX_APP_SECRET`。
- **管理员账号**：首个管理员已创建，账号 `admin` / 密码 `admin321`。

## 已知坑（开发注意事项）

1. **裸文字按钮不响应 tap**：微信小程序里 `<View className="text-sm text-primary" onClick={...}>` 只有文字样式、无 padding/背景时，点击区域极小且 `<Text>` 可能吃掉 tap 事件不冒泡。所有可点击 `<View>` 必须加 `padding` + `background`。
2. **ScrollView 的 padding 对 flex 子元素不可靠**：Taro 微信小程序里 `ScrollView` 的水平 padding 对带 `display:flex` 的子元素宽度约束不生效，会撑满全屏。做水平留白应下放到每个子元素自身加 `px-4`。
3. **Tailwind v4 opacity modifier 变实色**：`bg-primary/10`、`bg-destructive/10`、`bg-black/50` 会被 weapp-tailwindcss 编译成实色，导致白字叠实色背景不可见。已新增显式 rgba 工具类 `bg-primary-soft` / `bg-destructive-soft` / `bg-black-overlay` / `text-white` 替代（`src/app.css`）。
4. **项目列表页返回不刷新**：`useDidShow` 中 `!loaded` 短路会导致从创建页返回时列表不刷新，已改为每次返回都重新拉取。

## 功能概览

- **项目管理**：创建 / 编辑 / 删除项目，查看项目详情（总投入工时 = 投入成本 + 成员投入明细）。
- **工时登记**：按项目登记每日工时。
- **统计报表**：按成员 / 项目维度统计工时。
- **组织架构**：部门树管理、成员增删改、姓名防重校验。
- **个人中心**：微信登录 / 账号登录，编辑姓名（与组织架构姓名查重）、关联部门。
