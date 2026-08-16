# 项目上下文

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4

## 目录结构

```
├── public/                 # 静态资源
├── scripts/                # 构建与启动脚本
├── src/
│   ├── app/                # 页面路由与布局
│   │   ├── api/
│   │   │   └── recognize/  # 图片识别 API
│   │   │       └── route.ts
│   │   ├── page.tsx        # 主页面（图片上传 + 识别结果 + Excel 下载）
│   │   ├── layout.tsx      # 根布局
│   │   └── globals.css     # 全局样式
│   ├── components/ui/      # Shadcn UI 组件库
│   ├── hooks/              # 自定义 Hooks
│   ├── lib/                # 工具库
│   │   └── utils.ts        # 通用工具函数 (cn)
│   └── server.ts           # 自定义服务端入口
├── next.config.ts          # Next.js 配置
── package.json            # 项目依赖管理
── tsconfig.json           # TypeScript 配置
```

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。

## 核心功能

### 图片识别转 Excel
- **前端** (`src/app/page.tsx`)：图片上传（拖拽/点击）、预览、调用识别 API、展示识别结果表格、下载 Excel
- **后端** (`src/app/api/recognize/route.ts`)：接收图片文件 → base64 编码 → 调用 LLM 多模态识别 → 解析 JSON 返回结构化数据
- **依赖**：`coze-coding-dev-sdk`（LLM 调用）、`xlsx`（Excel 生成）

### 识别字段
- 品项名称、单位、实发数量
- 元数据：门店、订货日期、到货日期、收货人

## 开发规范

- 默认按 TypeScript strict 心智写代码
- 禁止隐式 any 和 as any
- 客户端组件使用 'use client'，避免 Hydration 错误
- 禁止使用 head 标签，使用 metadata 或 ReactDOM 方法
