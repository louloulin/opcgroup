/**
 * 社区城市分布区块 - 从 /api/communities 获取数据做 group by city + sort top 10。
 * Server component，Capacitor 兼容（使用 apiFetch 而非 localhost fetch）。
 */
import { CityChart } from "@/components/city-chart";
import { apiFetch } from "@/lib/api";

type Community = { city: string | null };

async function loadCityDistribution(): Promise<{ city: string; count: number }[]> {
  try {
    const res = await apiFetch("/api/communities", { next: { revalidate: 300 } });
    if (!res.ok) return [];
    const json = await res.json();
    const items: Community[] = Array.isArray(json?.data) ? json.data : [];
    const counts = new Map<string, number>();
    for (const c of items) {
      const k = (c.city ?? "其他").trim() || "其他";
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([city, count]) => ({ city, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  } catch {
    return [];
  }
}

export async function CommunityCityChart() {
  const data = await loadCityDistribution();

  if (data.length === 0) {
    return (
      <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground text-center">
        城市分布数据加载中…
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-card p-4 sm:p-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-semibold">社区城市分布</h3>
        <span className="text-xs text-muted-foreground">Top 10</span>
      </div>
      <CityChart data={data} />
    </div>
  );
}
