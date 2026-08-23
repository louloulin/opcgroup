/**
 * Client component that drives the "Bind Wallet" flow.
 *
 * It does NOT import viem — the heavy crypto lives in the wallet route handler.
 * We use window.ethereum directly to request a personal_sign, then POST the
 * message + signature back to /api/v1/identity/dids/wallet.
 *
 * viem import lives ONLY in src/lib/identity/siwe.ts which is reached by the
 * route handler — not the browser bundle.
 */
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Wallet, AlertTriangle, Check } from "lucide-react";

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
      isMetaMask?: boolean;
    };
  }
}

export type Identity = {
  id: string;
  did: string;
  method: string;
  chainId: number | null;
  address: string | null;
  isPrimary: boolean;
};

type BoundIdentity = { did: string; chainId: number; address: string };

export function BindWalletButton() {
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [address, setAddress] = React.useState("");
  const [chainId, setChainId] = React.useState("1");

  const reset = () => {
    setError(null);
    setAddress("");
    setChainId("1");
    setBusy(false);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (typeof window === "undefined" || !window.ethereum) {
      setError("未检测到 EVM 钱包（请安装 MetaMask 或 Rabby）");
      return;
    }
    if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
      setError("钱包地址格式不正确");
      return;
    }
    const numericChain = Number.parseInt(chainId, 10);
    if (!Number.isFinite(numericChain) || numericChain <= 0) {
      setError("Chain ID 必须是正整数");
      return;
    }
    setBusy(true);
    try {
      // 1) Mint a nonce from the server.
      const nonceRes = await fetch("/api/v1/auth/siwe/nonce", { cache: "no-store" });
      if (!nonceRes.ok) throw new Error(`nonce http ${nonceRes.status}`);
      const { nonce, expiresAt } = (await nonceRes.json()) as { nonce: string; expiresAt: string };
      if (new Date(expiresAt).getTime() < Date.now()) throw new Error("nonce already expired; refresh");

      // 2) Build the SIWE message in the browser (matches src/lib/identity/siwe.ts).
      const domain = window.location.host;
      const uri = window.location.origin;
      const message = buildSiweMessage({ domain, address, chainId: numericChain, nonce, uri });

      // 3) Ask the wallet to sign.
      const signature = (await window.ethereum.request({
        method: "personal_sign",
        params: [message, address],
      })) as `0x${string}`;

      // 4) POST the signature to the bind endpoint.
      const bindRes = await fetch("/api/v1/identity/dids/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, signature, chainId: numericChain, address }),
      });
      if (!bindRes.ok) {
        const body = await bindRes.json().catch(() => ({}));
        throw new Error(body?.error ?? `bind http ${bindRes.status}`);
      }
      const result = (await bindRes.json()) as BoundIdentity;
      setOpen(false);
      reset();
      if (typeof window !== "undefined") window.location.reload();
      return result;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(next) => { setOpen(next); if (!next) reset(); }}>
      <SheetTrigger
        render={(props) => (
          <Button {...props} variant="outline" className="gap-2">
            <Wallet className="h-4 w-4" />
            绑定钱包
          </Button>
        )}
      />
      <SheetContent>
        <SheetHeader>
          <SheetTitle>绑定 EVM 钱包 (did:pkh)</SheetTitle>
          <SheetDescription>
            通过 EIP-4361 (Sign-In with Ethereum) 签名一条消息，将钱包地址绑定为 did:pkh。
            签名不会触发链上交易。
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={onSubmit} className="space-y-4 px-4">
          <div className="space-y-2">
            <Label htmlFor="wallet-address">钱包地址</Label>
            <Input
              id="wallet-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="0x…"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wallet-chain">Chain ID</Label>
            <Input
              id="wallet-chain"
              value={chainId}
              onChange={(e) => setChainId(e.target.value)}
              placeholder="1 = Ethereum Mainnet, 137 = Polygon…"
              inputMode="numeric"
            />
          </div>
          {error && (
            <p className="flex items-center gap-2 text-sm text-destructive">
              <AlertTriangle className="h-4 w-4" />
              {error}
            </p>
          )}
          <SheetFooter>
            <Button type="submit" disabled={busy}>
              {busy ? "签名中…" : "签名并绑定"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function buildSiweMessage(args: {
  domain: string;
  address: string;
  chainId: number;
  nonce: string;
  uri: string;
}): string {
  return [
    `${args.domain} wants you to sign in with your Ethereum account:`,
    args.address,
    "",
    "Sign in to OPC Group. This signature does not trigger a transaction.",
    "",
    `URI: ${args.uri}`,
    "Version: 1",
    `Chain ID: ${args.chainId}`,
    `Nonce: ${args.nonce}`,
    `Issued At: ${new Date().toISOString()}`,
  ].join("\n");
}

/**
 * Renders a single DID row with method badge, copy button, and primary marker.
 */
export function IdentityRow({ identity }: { identity: Identity }) {
  const [copied, setCopied] = React.useState(false);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(identity.did);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // best-effort
    }
  };
  return (
    <div className="flex items-center justify-between rounded-lg border border-border/50 bg-muted/30 p-3">
      <div className="space-y-1 min-w-0">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-mono text-[10px]">
            {identity.method}
          </Badge>
          {identity.isPrimary && <Badge>主</Badge>}
          {identity.address && (
            <span className="text-xs text-muted-foreground truncate">
              {identity.address.slice(0, 6)}…{identity.address.slice(-4)}
            </span>
          )}
        </div>
        <p className="font-mono text-xs break-all">{identity.did}</p>
      </div>
      <Button variant="ghost" size="icon" onClick={onCopy} aria-label="复制 DID">
        {copied ? <Check className="h-4 w-4 text-green-500" /> : <CopyIcon className="h-4 w-4" />}
      </Button>
    </div>
  );
}

function CopyIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}