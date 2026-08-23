import { Card, CardContent } from "@/components/ui/card";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";

export const metadata: Metadata = {
  title: "隐私政策",
  description: "OPC Group 隐私政策",
};

export default function PrivacyPage() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <h1 className="text-3xl font-bold mb-2">隐私政策</h1>
      <p className="text-sm text-muted-foreground mb-8">最后更新：2026年6月</p>

      <div className="space-y-4">
        <Card>
          <CardContent className="pt-4">
            <h2 className="text-lg font-semibold mb-2">1. 信息收集</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              我们在你注册和使用 OPC Group 服务时收集你主动提供的信息，包括但不限于姓名、手机号、邮箱、身份类型、业务类型、项目名称和简介。我们也会自动收集设备信息（如浏览器类型、IP 地址）以改善服务体验。
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <h2 className="text-lg font-semibold mb-2">2. 信息使用</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              我们使用收集的信息来：提供和维护 OPC Group 服务；处理你的入驻申请和认证；向你发送服务通知和更新；根据你的偏好推荐社区和内容；分析和改善我们的产品和服务。我们不会将你的信息用于与上述目的无关的用途。
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <h2 className="text-lg font-semibold mb-2">3. 信息保护</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              我们采用行业标准的安全措施保护你的个人信息，包括数据加密传输（HTTPS）、访问控制和定期安全审计。我们尽力防止未经授权的访问、使用、修改或泄露，但请注意互联网环境不存在绝对安全。
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <h2 className="text-lg font-semibold mb-2">4. 信息共享</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              未经你的明确同意，我们不会将你的个人信息出售、交易或共享给第三方。以下情况除外：为遵守法律法规或响应政府请求；为保护 OPC Group 的合法权益；在合并、收购或资产出售等企业变更中转移数据（届时会通知你）。
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <h2 className="text-lg font-semibold mb-2">5. Cookie 使用</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              我们使用必要的 Cookie 来保证网站正常运行，以及分析 Cookie 来了解使用情况。你可以在浏览器设置中管理或禁用 Cookie，但这可能影响部分功能的正常使用。
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <h2 className="text-lg font-semibold mb-2">6. 你的权利</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              你拥有以下权利：访问和查看我们持有的你的个人信息；要求更正不准确的信息；要求删除你的个人信息（在法律允许范围内）；随时撤回你的同意。行使这些权利请联系我们。
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <h2 className="text-lg font-semibold mb-2">7. 政策更新</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              我们可能会不定期更新本隐私政策。更新后的政策将在本页面发布，重大变更我们会通过网站通知或邮件告知。建议你定期查看本页面以了解最新隐私政策。
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <h2 className="text-lg font-semibold mb-2">8. 联系我们</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              如果你对本隐私政策有任何疑问、意见或请求，请通过以下方式联系我们：<br />
              邮箱：contact@opcgroup.com<br />
              地址：深圳市南山区科技园 OPC 创业中心
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
