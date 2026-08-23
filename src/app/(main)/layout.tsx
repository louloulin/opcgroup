import { ConditionalAppTabBar } from "@/components/navigation/conditional-tab-bar";
import { FloatingActionBar } from "@/components/floating-action-bar";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="flex-1 pb-14 md:pb-0">{children}</main>
      <ConditionalAppTabBar />
      <FloatingActionBar />
    </>
  );
}
