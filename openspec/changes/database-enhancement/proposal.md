## Why

OPC 社区平台已完成 5 个迭代（平台骨架、数据库集成、AI Agent 管理后台、多模型动态切换、Agent 收尾），拥有 46 个页面、25 个 API 路由和 18 张数据库表。但当前系统存在三个核心问题：1) Supabase 本地环境未验证启动，前后端数据通路未端到端测试；2) 大量页面可能存在渲染错误、数据流断裂等质量隐患；3) 数据库 schema 的 RLS 策略、索引优化等基础设施不完善。现在是归档已有成果、系统性地验证和加固整个平台的最佳时机。

## What Changes

- 本地启动 Supabase + Next.js dev server，验证全栈数据通路
- 全面审查 46 个页面（18 前台 + 22 后台 + 6 独立页），修复渲染错误和数据流问题
- 审查 25 个 API 路由的可用性和错误处理
- 完善 18 张数据库表的 RLS 策略、索引和约束
- 确保登录/注册认证流程端到端可用
- 验证核心数据流（广场、雷达、新闻、社区）从数据库正确读取
- 归档已完成的 5 个 change，更新文档

## Capabilities

### New Capabilities
- `page-quality-audit`: 全页面质量审查与修复，覆盖渲染正确性、数据流完整性、UI 一致性
- `database-hardening`: 数据库加固，包括 RLS 策略完善、索引优化、schema 约束补全
- `dev-environment-verification`: 本地开发环境验证，确保 Supabase + Next.js 全栈可运行
- `change-archive`: 归档已完成的 5 个 OpenSpec change

### Modified Capabilities
<!-- 本次不修改现有 capability 的 spec 级别行为，仅加固和修复 -->

## Impact

- 所有 `src/app/` 下页面组件和路由文件（~70+ 文件）
- `supabase/migrations/` 目录下的迁移文件
- `src/lib/supabase/` 下的客户端和服务器端工具
- `src/lib/database.types.ts` TypeScript 类型定义
- `openspec/changes/archive/` 归档目录
