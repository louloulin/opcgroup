import type { CommunityNote } from "./note-card";
import { NoteCard } from "./note-card";

/**
 * NoteMasonry — A3 瀑布流。
 * CSS columns: 桌面 4 / 平板 3 / 手机 2。
 * 卡片自身高度由内容决定 (NoteCard 用 break-inside-avoid 防止断裂)。
 */
export function NoteMasonry({ notes }: { notes: CommunityNote[] }) {
  if (notes.length === 0) {
    return (
      <div className="text-center text-muted-foreground py-12">还没有笔记,去发第一篇吧</div>
    );
  }
  return (
    <div className="columns-2 md:columns-3 lg:columns-4 gap-4">
      {notes.map((n) => (
        <NoteCard key={n.id} n={n} />
      ))}
    </div>
  );
}
