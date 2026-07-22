-- 创建部门成员表
CREATE TABLE public.department_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  position TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(department_id, user_id)
);

-- 创建索引以加速查询
CREATE INDEX idx_department_members_department_id ON public.department_members(department_id);
CREATE INDEX idx_department_members_user_id ON public.department_members(user_id);

-- 添加注释
COMMENT ON TABLE public.department_members IS '部门成员关系表，记录用户所属部门和职位';
COMMENT ON COLUMN public.department_members.id IS '成员关系唯一标识';
COMMENT ON COLUMN public.department_members.department_id IS '所属部门ID';
COMMENT ON COLUMN public.department_members.user_id IS '用户ID';
COMMENT ON COLUMN public.department_members.position IS '职位/角色';
