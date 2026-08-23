/**
 * Chat Relevance scorer (heuristic).
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * For each (query, response) pair, rates:
 *   - answer-length      (0..1)
 *   - contains-keywords  (0..1): does response mention query keywords
 *   - cites-source       (0..1): response contains a URL
 *   - non-empty          (0..1): trivial
 *
 * Returns weighted score 0..1 and a list of reasons for the dashboard.
 */
import { z } from "zod";

const PairSchema = z.object({
  query: z.string(),
  response: z.string(),
  urls: z.array(z.string().url()).optional(),
});

export type ChatRelevanceInput = z.infer<typeof PairSchema>;

export type ChatRelevanceOutput = {
  score: number;
  dimensions: {
    answerLength: number;
    containsKeywords: number;
    citesSource: number;
    nonEmpty: number;
  };
  reasons: string[];
};

const STOP = new Set(["a", "the", "is", "of", "to", "and", "in", "for", "on", "with", "what", "how", "can", "do", "you", "i"]);

export function scoreChatRelevance(input: ChatRelevanceInput): ChatRelevanceOutput {
  const reasons: string[] = [];
  // 1) non-empty
  const ne = input.response.trim().length > 0 ? 1 : 0;
  if (!ne) reasons.push("response-empty");

  // 2) length
  const rlen = input.response.trim().length;
  let al = 0.3;
  if (rlen === 0) { al = 0; reasons.push("length-zero"); }
  else if (rlen < 40) { al = 0.4; reasons.push("length-short"); }
  else if (rlen <= 1200) { al = 1; reasons.push("length-good"); }
  else { al = 0.6; reasons.push("length-too-long"); }

  // 3) keyword overlap
  const qTokens = input.query.toLowerCase().split(/\s+/).filter((w) => w.length >= 3 && !STOP.has(w));
  const lower = input.response.toLowerCase();
  let hits = 0;
  for (const tok of qTokens) if (lower.includes(tok)) hits++;
  const kw = qTokens.length === 0 ? 1 : Math.min(1, hits / Math.max(1, Math.min(qTokens.length, 3)));
  if (kw < 0.5) reasons.push("keyword-miss");

  // 4) cites source
  const hasUrlInText = /https?:\/\/\S+/.test(input.response);
  const cs = hasUrlInText || (input.urls && input.urls.length > 0) ? 1 : 0;
  if (!cs) reasons.push("no-citation");

  const score = ne * 0.1 + al * 0.3 + kw * 0.4 + cs * 0.2;
  return {
    score,
    dimensions: { answerLength: al, containsKeywords: kw, citesSource: cs, nonEmpty: ne },
    reasons,
  };
}
