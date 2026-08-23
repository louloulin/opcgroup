/**
 * Server component that lists the user's bound DIDs and offers "Bind Wallet"
 * and (if configured) "Bind WeChat" buttons.
 */
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Fingerprint } from "lucide-react";
import { getAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/observability/log";
import { BindWalletButton, IdentityRow, type Identity } from "./identity-card.client";

type Props = {
  userId: string;
};

export async function IdentityCard({ userId }: Props) {
  const admin = getAdminClient();
  let identities: Identity[] = [];
  if (admin) {
    const { data, error } = await admin
      .from("user_identities" as never)
      .select("id, did, method, chain_id, address, is_primary")
      .eq("user_id" as never, userId)
      .order("is_primary" as never, { ascending: false })
      .order("created_at" as never, { ascending: true });
    if (error) {
      logError("identity-card/load", error, { userId });
    } else {
      identities = ((data as unknown as Array<{
        id: string;
        did: string;
        method: string;
        chain_id: number | null;
        address: string | null;
        is_primary: boolean;
      }>) ?? []).map((r) => ({
        id: r.id,
        did: r.did,
        method: r.method,
        chainId: r.chain_id,
        address: r.address,
        isPrimary: r.is_primary,
      }));
    }
  }

  const wechatConfigured = !!process.env.WECHAT_APPID && !!process.env.WECHAT_SECRET;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Fingerprint className="h-5 w-5" />
          去中心化身份 (DID)
        </CardTitle>
        <CardDescription>
          绑定 Web3 钱包或社交账号，跨平台携带你的身份。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {identities.length === 0 ? (
          <p className="text-sm text-muted-foreground">尚未绑定任何 DID。点击下方按钮开始。</p>
        ) : (
          <div className="space-y-2">
            {identities.map((id) => (
              <IdentityRow key={id.id} identity={id} />
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2 pt-2">
          <BindWalletButton />
          {wechatConfigured && (
            <a
              href="/api/auth/wechat/start"
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground"
            >
              绑定微信
            </a>
          )}
        </div>
      </CardContent>
    </Card>
  );
}