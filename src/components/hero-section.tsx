"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { AnimatedCounter } from "@/components/motion/animated-counter";

const WORDS = ["创业者", "独立开发者", "数字游民", "AI Agent", "一人公司"];

export function HeroSection({ communityCount, cityCount, productCount, newsCount }: {
  communityCount: number;
  cityCount: number;
  productCount: number;
  newsCount: number;
}) {
  const [wordIdx, setWordIdx] = useState(0);
  const [fade, setFade] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      setFade(false);
      setTimeout(() => {
        setWordIdx((i) => (i + 1) % WORDS.length);
        setFade(true);
      }, 300);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  return (
    <section className="relative overflow-hidden py-20 md:py-32">
      {/* Animated gradient background */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-br from-violet-500/10 via-background to-cyan-500/10" />
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-cyan-500/5 rounded-full blur-3xl animate-pulse [animation-delay:1s]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-violet-500/3 rounded-full blur-[100px] animate-pulse [animation-delay:2s]" />
      </div>

      <div className="container mx-auto px-4 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6 border border-primary/20">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
          </span>
          AI Agent + 人工审核 · 数据闭环
        </div>

        <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-6">
          <span className="bg-gradient-to-r from-foreground via-foreground to-foreground/70 bg-clip-text">
            面向
          </span>{" "}
          <span className={`inline-block bg-gradient-to-r from-primary via-violet-500 to-cyan-500 bg-clip-text text-transparent transition-all duration-300 ${fade ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"}`}>
            {WORDS[wordIdx]}
          </span>{" "}
          <br className="hidden md:block" />
          <span className="bg-gradient-to-r from-foreground via-foreground to-foreground/70 bg-clip-text">
            的 OPC 社区平台
          </span>
        </h1>

        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
          收录 <span className="text-foreground font-semibold">{communityCount}+</span> 个 OPC 社区、
          <span className="text-foreground font-semibold">{cityCount}</span> 座城市、
          <span className="text-foreground font-semibold">{productCount}+</span> 款产品，
          <br className="hidden md:block" />
          AI Agent 实时发现 + 人工审核上架，打造人机共生的创业生态
        </p>

        {/* Stats bar — staggered entry + animated counters */}
        <motion.div
          className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto mb-12"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: { opacity: 0 },
            visible: { opacity: 1, transition: { staggerChildren: 0.08, delayChildren: 0.2 } },
          }}
        >
          {[
            { label: "OPC 社区", value: communityCount, suffix: "+", icon: "🏘️" },
            { label: "覆盖城市", value: cityCount, suffix: "", icon: "📍" },
            { label: "入驻产品", value: productCount, suffix: "+", icon: "🚀" },
            { label: "最新资讯", value: newsCount, suffix: "", icon: "📰" },
          ].map((s) => (
            <motion.div
              key={s.label}
              variants={{
                hidden: { opacity: 0, y: 12 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } },
              }}
              whileHover={{ y: -3, transition: { duration: 0.2 } }}
              className="relative group card-hover"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-[var(--brand-500)]/5 to-[var(--brand-accent-500)]/5 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative p-4 rounded-xl border border-border/50 bg-background/50 backdrop-blur-sm">
                <div className="text-2xl mb-1">{s.icon}</div>
                <div className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-[var(--brand-500)] to-[var(--brand-700)] bg-clip-text text-transparent">
                  <AnimatedCounter value={s.value} format={(n) => Math.round(n).toLocaleString()} />
                  {s.suffix}
                </div>
                <div className="text-xs text-muted-foreground mt-1">{s.label}</div>
              </div>
            </motion.div>
          ))}
        </motion.div>

      </div>
    </section>
  );
}
