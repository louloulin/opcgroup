/**
 * Discovery Quality scorer (heuristic, no LLM cost).
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * Rates a discovered item 0..1 across 4 dimensions and returns weighted average.
 *
 * Dimensions:
 *   - title-quality     (0..1): length, no caps spam
 *   - summary-coverage  (0..1): length, mentions entity
 *   - image-present     (0..1): boolean
 *   - dedupe-clean      (0..1): URL is unique-looking (not shortener)
 */
import { z } from "zod";

const ItemSchema = z.object({
  url: z.string().url(),
  title: z.string(),
  summary: z.string(),
  image: z.string().url().optional(),
});

export type DiscoveryQualityInput = z.infer<typeof ItemSchema>;

export type DiscoveryQualityOutput = {
  score: number;
  dimensions: {
    titleQuality: number;
    summaryCoverage: number;
    imagePresent: number;
    dedupeClean: number;
  };
  reasons: string[];
};

export function scoreDiscoveryQuality(input: DiscoveryQualityInput): DiscoveryQualityOutput {
  const reasons: string[] = [];
  // 1) title quality
  const tlen = input.title.trim().length;
  let titleQ = 0.5;
  if (tlen === 0) { titleQ = 0; reasons.push("title-empty"); }
  else if (tlen < 10) { titleQ = 0.3; reasons.push("title-too-short"); }
  else if (tlen > 200) { titleQ = 0.5; reasons.push("title-too-long"); }
  else if (tlen >= 20 && tlen <= 120) { titleQ = 1; reasons.push("title-good"); }
  else { titleQ = 0.7; reasons.push("title-ok"); }
  // caps spam
  if (/[A-Z]{8,}/.test(input.title)) { titleQ -= 0.2; reasons.push("title-caps-spam"); }

  // 2) summary coverage
  const slen = input.summary.trim().length;
  let summaryC = 0.5;
  if (slen === 0) { summaryC = 0; reasons.push("summary-empty"); }
  else if (slen < 40) { summaryC = 0.3; reasons.push("summary-too-short"); }
  else if (slen > 280) { summaryC = 0.6; reasons.push("summary-truncated"); }
  else { summaryC = 1; reasons.push("summary-good"); }

  // 3) image present
  const imageP = input.image ? 1 : 0;
  if (!input.image) reasons.push("image-missing");

  // 4) dedupe clean
  let dedupeC = 1;
  try {
    const host = new URL(input.url).hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local")) {
      dedupeC = 0; reasons.push("url-localhost");
    } else if (/bit\.ly|tinyurl|t\.co|goo\.gl|ow\.ly/.test(host)) {
      dedupeC = 0.3; reasons.push("url-shortener");
    }
  } catch {
    dedupeC = 0; reasons.push("url-invalid");
  }

  const score = titleQ * 0.3 + summaryC * 0.4 + imageP * 0.15 + dedupeC * 0.15;
  return {
    score,
    dimensions: { titleQuality: titleQ, summaryCoverage: summaryC, imagePresent: imageP, dedupeClean: dedupeC },
    reasons,
  };
}
