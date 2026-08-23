import { redirect } from "next/navigation";

/**
 * /marketplace 已合并至 /community/jobs。
 * Marketplace 现在是社区的"协作悬赏"扩展，不再是独立市场首页。
 * 发布需求子路径 /marketplace/new 仍保留以兼容现有流程。
 */
export default function MarketplaceRedirectPage() {
  redirect("/community/jobs");
}
