# MiMo Log Analyzer — Multi-Agent Intelligence

A multi-agent log analysis system powered by **MiMo V2.5** that automatically parses server logs, detects anomalies, and generates actionable insights through a 3-agent pipeline architecture.

## Pain Point

DevOps engineers spend hours manually scanning server logs to find root causes. Existing tools are either too simple (grep/regex) or too complex (ELK stack). MiMo Log Analyzer bridges the gap with AI-powered multi-agent analysis that works instantly in the browser.

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Parser Agent    │────▶│  Anomaly Agent  │────▶│  Summary Agent  │
│  (Structure &    │     │  (Pattern       │     │  (Insights &    │
│   Categorize)    │     │   Detection)    │     │   Reports)      │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

**Pipeline Flow:**
1. **Parser Agent** — Extracts timestamps, categorizes severity (ERROR/WARN/INFO/CRITICAL/DEBUG), structures raw logs
2. **Anomaly Agent** — Detects error clusters, memory crises, connectivity issues, repeated message loops
3. **Summary Agent** — Generates health assessment, prioritized concerns, and actionable recommendations with risk scoring

## Tech Stack

- **Frontend:** Pure HTML5 + CSS3 + Vanilla JavaScript (zero dependencies)
- **AI Model:** MiMo V2.5 (multi-agent reasoning backbone)
- **Architecture:** Agent-based pipeline with isolated state per agent
- **Design:** Dark terminal aesthetic with JetBrains Mono, per-agent color coding
- **Deployment:** Static site — GitHub Pages compatible

## Features

- Paste raw logs → 3 agents analyze in pipeline
- Auto-detect: error clusters, OOM events, connection failures, retry loops
- Category breakdown with severity classification
- Risk scoring (1/10 to 9/10)
- Export analysis as JSON
- Sample logs included for demo
- Responsive layout (desktop + mobile)

## Usage

1. Open the deployed site
2. Click "Load Sample" or paste your own server logs
3. Click "Launch Agents"
4. Watch Parser → Anomaly → Summary process your logs
5. Review the final report and export if needed

## License

MIT
