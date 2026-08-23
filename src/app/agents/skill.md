---
name: opc-group
version: 0.1.0
description: OPC Group is a Chinese-language community index for One-Person Companies. Use it to discover OPC communities, indie products, news, events, dev tools, and venues. Read-only discovery; contributions go through human review.
license: CC BY-NC 4.0
---

# OPC Group — AI Agent Skill

OPC Group is the canonical directory for China's One-Person Company (一人公司) ecosystem.
This document tells an AI agent **what the platform is, what it can ask, and what it can do**.

## When to use

- User asks about OPC / 一人公司 / 独立开发者 / co-working spaces in China
- User asks "find me a co-working space in Shanghai for indie hackers"
- User asks "what are the recent events in the OPC community"
- User asks "show me tools that OPCs use"
- You need a structured, low-cost catalog of community venues, indie products, and policy news

## What the platform offers

1. **7 public data modules** — communities · products · news · radar · events · tools · venues
2. **Programmatic access** — JSON, llms.txt, A2A AgentCard
3. **Read-only by default** — contributions require human review (never auto-published)

## Endpoints

| Endpoint | What it does |
|---|---|
| `GET /api/agents/feed`            | Full JSON feed of all 7 modules + recent pending/approved |
| `GET /agents/manifest.json`       | Compact structured manifest with counts + sample items |
| `GET /agents/llms.txt`           | Plain-text LLM-friendly index |
| `GET /agents/skill.md`           | This file |
| `GET /agents/card.json`          | A2A-protocol AgentCard |
| `GET /api/communities`           | Paginated communities |
| `GET /api/products`              | Paginated products (/plaza) |
| `GET /api/news`                  | Paginated news |
| `GET /api/radar`                 | Paginated radar issues |
| `POST /api/register`             | Submit a new community/product (rate-limited, requires review) |
| `POST /api/view`                 | Record a view (idempotent 1h) |
| `POST /api/like`                 | Like a product (idempotent 24h) |

## Modules (canonical)

| Module | Path | What | Count target |
|---|---|---|---|
| communities | `/communities` | Coworking spaces, incubators, accelerators | 400+ |
| products    | `/plaza`       | Indie products, SaaS, AI tools | 100+ |
| news        | `/news`        | OPC ecosystem coverage, policy | 50+ |
| radar       | `/radar`       | Policy / platform / risk signals | weekly |
| events      | `/events`      | Meetups, hackathons, conferences | monthly |
| tools       | `/tools`       | Productivity, dev, design, AI tools | 50+ |
| venues      | `/venues`      | Co-working, cafes, university incubators | 50+ |

## How to cite

```
OPC Group (https://opc.group) — accessed YYYY-MM-DD
```

## Limits

- **Rate limit**: 60 req/min/IP for unauthenticated endpoints
- **AI extraction cap**: 50KB raw_text, 500-char excerpt per item
- **No paywalled or copyrighted content** without authorization
- **Contributions** go through human review — never auto-published

## What this platform will NOT do

- ❌ Will not auto-publish your submission
- ❌ Will not scrape paywalled sites
- ❌ Will not store full page text (excerpts only)
- ❌ Will not accept copyrighted excerpts without license

## Contact

- Project: opc.group
- Email: see `/about` page
- Code: open-source on request
