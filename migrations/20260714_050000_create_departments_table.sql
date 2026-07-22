-- 创建部门表（支持树状结构）
CREATE TABLE public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  parent_id UUID REFERENCES public.departments(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 创建索引以加速查询
CREATE INDEX idx_departments_parent_id ON public.departments(parent_id);

-- 添加注释
COMMENT ON TABLE public.departments IS '组织架构部门表，支持树状层级结构';
COMMENT ON COLUMN public.departments.id IS '部门唯一标识';
COMMENT ON COLUMN public.departments.name IS '部门名称';
COMMENT ON COLUMN public.departments.parent_id IS '父部门ID，NULL表示根部门';
