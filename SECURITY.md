# Security Policy

## Supported Versions

| 版本 | 支持状态 |
| --- | --- |
| `main` / `feat/new-ui` | ✅ Active development |
| `v0.1.x` | ✅ Critical fixes only |
| `< v0.1.0` | ❌ End of life |

## Reporting a Vulnerability

**请勿在公开 Issue 提安全漏洞。**

- 邮件：security@opc-group.dev
- GitHub：<https://github.com/opcgroup/opc-group/security/advisories/new>（推荐）
- PGP：见 [SECURITY-PGP.asc](SECURITY-PGP.asc)（如有）

我们承诺：

- **48 小时内**首次回复确认
- **7 天内**给出评估结论（接受 / 拒绝 / 需更多信息）
- 修复后会公开致谢（除非你要求匿名）

## Disclosure Timeline

| Day | 行动 |
| --- | --- |
| 0 | 你提交漏洞报告 |
| 1-2 | 我们确认收到 |
| 3-7 | 评估严重性、影响范围、复现步骤 |
| 7-30 | 修复、复测、内部预发验证 |
| 30+ | 公开披露 + 致谢（除非要求匿名） |

Critical 漏洞可能 72 小时内出补丁。

## Scope

以下范围内的问题我们接收并处理：

- `/src/app/api/**` 鉴权 / 越权
- `/src/lib/supabase/admin*` 权限边界
- RLS / SECURITY DEFINER 配置错误
- 注册表单绕过速率限制 / honeypot
- 敏感 env 变量泄漏到客户端 bundle
- 任意文件读 / 写（Capacitor 桥接）
- 注入（SQL / NoSQL / command / template）

不在范围内的：

- DoS / DDoS（提交，但不优先）
- 第三方依赖漏洞（会跟进 Dependabot）
- 自托管部署中的配置错误

## Hall of Fame

<details>
<summary>暂无公开致谢</summary>

我们会在这里列出经授权公开披露的安全研究员。
</details>

## Security Best Practices

贡献者请遵守：

- ❌ 不要在客户端组件 import `@/lib/supabase/admin`
- ❌ 不要把 service role key 放到 `NEXT_PUBLIC_*`
- ❌ 不要 `dangerouslySetInnerHTML` 未净化的内容
- ✅ 用 `SECURITY DEFINER` RPC 处理写入
- ✅ 用 `src/lib/supabase/fingerprint.ts` 的 anon fingerprint 做去重

## See Also

- [SECURITY-AUDIT.md](SECURITY-AUDIT.md)（如有内部审计）
- [TROUBLESHOOTING.md §安全](docs/TROUBLESHOOTING.md)
