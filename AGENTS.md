# 部门工时管理小程序 - 技术上下文

## Dependencies
- `zustand` - 全局状态管理（项目、工时）
- `@supabase/supabase-js` - 云服务客户端

## Architecture
- **API层** (`src/api/`): projects.ts, work-logs.ts, profiles.ts - 封装 Supabase 调用
- **Store层** (`src/store/`): projects-store.ts, work-logs-store.ts - zustand 状态管理
- **页面**:
  - `pages/projects/` - 项目列表/详情/新建
  - `pages/work-log/` - 工时登记
  - `pages/report/` - 工时统计报表
  - `pages/profile/` - 个人中心
  - `pages/login/` - 登录页（模板内置）

## Patterns / Constraints
- 项目增删改仅管理员权限，其他人只读
- 工时登记：用户只能操作自己的记录
- RLS 策略通过 `has_role()` 函数检查 admin 角色
- 用户名登录自动包 `{username}@meoo.local` 虚拟邮箱

## What Didn't Work
- ❌ RLS 策略使用 `has_role()` 函数 → 导致 `user_roles` 表无限递归 → 禁用该表 RLS
- ❌ H5 环境 `reLaunch` 跳转不可靠 → 改用 `redirectTo` + 轮询等待 auth 状态
- ❌ project_members 表启用 RLS → INSERT/UPDATE 被拦截，成员无法写入 → 禁用该表 RLS
- ❌ Taro H5 环境 `<Text>` / `<text>` 组件内文字不显示（纯色块）→ 改用原生 HTML 标签或调整样式方案
- ❌ Picker 滚轮选择姓名不适合大量数据 → 改用部门树+成员列表的选择器模式

## Lessons
- 登录成功后轮询等待 auth 状态同步（最多 3 秒），用 `redirectTo` 跳转
- 权限检查必须等 `authLoaded && user` 都为 true 后再执行
- `user_roles` 表和 `project_members` 表都禁用 RLS，避免递归和写入拦截问题
- profiles 表字段 `name` 表示姓名，与项目负责人字段一致
- 新建/编辑项目时负责人和参与者只能从组织架构中选择（禁止手动输入），直接保存姓名到 project_members.member_name，不依赖 user_id；用户注册后通过 linkUserToDepartment() 自动关联
- 工时填报页面根据当前登录用户的姓名从 `project_members` 表匹配参与的项目，只显示匹配到的项目
- 工时记录支持用户自行编辑和删除已提交的记录
- 个人中心姓名字段不可手动编辑，需由管理员在"组织架构管理"中预先添加
- H5 环境登录成功后使用 `reLaunch` 清除所有页面栈并跳转到首页，确保新页面能获取到最新的 auth 状态
- 项目详情页显示项目成员列表（从 project_members 表读取），不显示总工时；统计报表页的参与人数也从 project_members 表读取，而非从工时记录统计
- 管理员可在项目详情页点击"编辑"按钮进入编辑页面，修改项目信息、负责人和参与者
- 组织架构管理：创建 departments 表（树状结构，parent_id 指向父部门）和 department_members 表（存储成员姓名 member_name，用户注册后通过姓名自动关联 user_id），用于统一管理项目成员来源；先构建组织架构再等待用户注册匹配
