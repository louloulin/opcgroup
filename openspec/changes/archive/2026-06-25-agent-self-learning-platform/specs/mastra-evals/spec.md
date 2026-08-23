# mastra-evals Specification

## Purpose
Wire up `LLMRubric`-based evals so we can quantify the quality of Discovery runs and Chat responses over time. Without evals we have no way to know if a model upgrade or prompt tweak actually improved things.

## ADDED Requirements

### Requirement: Discovery-quality eval rubric

`src/mastra/evals/discovery-quality.ts` MUST export a `discoveryQuality` metric that scores a sample of persisted items against an LLMRubric (relevance, freshness, completeness).

#### Scenario: Eval reports scores per source
- **WHEN** the eval is run over the last 24h of items grouped by source
- **THEN** the output MUST include a mean score (0-1) per source
- **AND** sources with mean <0.4 MUST be flagged for review

### Requirement: Chat-relevance eval rubric

`src/mastra/evals/chat-relevance.ts` MUST export a `chatRelevance` metric that scores sampled chat transcripts against an LLMRubric (groundedness, relevance, helpfulness).

#### Scenario: Chat eval reports regression
- **WHEN** the eval is run against the last 50 chat transcripts
- **THEN** a mean score MUST be produced
- **AND** a drop >0.1 from the prior week MUST emit a warning in `/admin/agent`
