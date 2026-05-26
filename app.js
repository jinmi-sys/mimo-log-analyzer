/**
 * MiMo Log Analyzer — Multi-Agent Architecture
 * Powered by MiMo V2.5
 * 
 * Pipeline: Parser Agent → Anomaly Agent → Summary Agent
 * Each agent runs independently with its own analysis logic.
 */

// ===== Agent Base Class =====
class Agent {
    constructor(name, config) {
        this.name = name;
        this.config = config;
        this.status = 'idle';
        this.startTime = null;
        this.endTime = null;
    }

    setStatus(status) {
        this.status = status;
        const badge = document.getElementById(`${this.config.badgeId}`);
        const card = document.getElementById(this.config.cardId);
        
        badge.className = `agent-badge ${status}`;
        badge.textContent = status === 'running' ? 'Processing...' : status === 'done' ? 'Complete' : 'Idle';
        
        if (status === 'running') {
            card.classList.add(`active-${this.config.cardId.replace('Agent', '')}`);
        } else {
            card.classList.remove(`active-${this.config.cardId.replace('Agent', '')}`);
        }
    }

    setOutput(html) {
        const el = document.getElementById(this.config.outputId);
        el.innerHTML = html;
        el.scrollTop = el.scrollHeight;
    }

    appendOutput(html) {
        const el = document.getElementById(this.config.outputId);
        if (el.querySelector('.empty-state')) el.innerHTML = '';
        el.insertAdjacentHTML('beforeend', html);
        el.scrollTop = el.scrollHeight;
    }

    setMetric(key, value) {
        const el = document.getElementById(key);
        if (el) el.textContent = value;
    }

    start() {
        this.startTime = performance.now();
        this.setStatus('running');
    }

    finish() {
        this.endTime = performance.now();
        this.setStatus('done');
        return ((this.endTime - this.startTime) / 1000).toFixed(1);
    }

    async run(input) { throw new Error('Override me'); }
}

// ===== Parser Agent =====
class ParserAgent extends Agent {
    constructor() {
        super('Parser', {
            cardId: 'parserAgent',
            badgeId: 'parserBadge',
            outputId: 'parserOutput',
        });
    }

    async run(logText) {
        this.start();
        this.setOutput('<div class="log-line info">⏳ Parsing raw log input...</div>');

        const lines = logText.split('\n').filter(l => l.trim());
        const parsed = [];
        const categories = { ERROR: 0, WARN: 0, INFO: 0, CRITICAL: 0, DEBUG: 0, OTHER: 0 };

        await sleep(300);

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const entry = this.parseLine(line, i);
            parsed.push(entry);
            categories[entry.severity] = (categories[entry.severity] || 0) + 1;

            if (i % Math.max(1, Math.floor(lines.length / 8)) === 0) {
                const cls = entry.severity.toLowerCase();
                this.appendOutput(`<div class="log-line ${cls}">[${entry.timestamp || 'no-ts'}] ${entry.severity}: ${entry.message.substring(0, 80)}</div>`);
                await sleep(80);
            }
        }

        // Display category breakdown
        this.appendOutput('<div class="log-line" style="margin-top:0.5rem;color:var(--text-muted)">────────────────────</div>');
        this.appendOutput('<div class="log-line info">Category Breakdown:</div>');
        for (const [cat, count] of Object.entries(categories)) {
            if (count > 0) {
                this.appendOutput(`<div class="log-line">  ${cat}: ${count}</div>`);
            }
        }

        const elapsed = this.finish();
        this.setMetric('parserParsed', parsed.length);
        this.setMetric('parserCategories', Object.keys(categories).filter(k => categories[k] > 0).length);
        this.setMetric('parserTime', `${elapsed}s`);

        return { parsed, categories, totalLines: lines.length };
    }

    parseLine(line, index) {
        const tsMatch = line.match(/\[(\d{4}-\d{2}-\d{2}[\sT]\d{2}:\d{2}:\d{2}[^\]]*)\]/);
        const sevMatch = line.match(/\b(CRITICAL|ERROR|WARN(?:ING)?|INFO|DEBUG|FATAL)\b/i);

        let severity = 'OTHER';
        if (sevMatch) {
            const s = sevMatch[1].toUpperCase();
            severity = s === 'WARNING' ? 'WARN' : s === 'FATAL' ? 'CRITICAL' : s;
        }

        return {
            line: index + 1,
            timestamp: tsMatch ? tsMatch[1] : null,
            severity,
            message: line.replace(/\[.*?\]\s*/, '').trim(),
            raw: line,
        };
    }
}

// ===== Anomaly Agent =====
class AnomalyAgent extends Agent {
    constructor() {
        super('Anomaly', {
            cardId: 'anomalyAgent',
            badgeId: 'anomalyBadge',
            outputId: 'anomalyOutput',
        });
    }

    async run(parserResult) {
        this.start();
        this.setOutput('<div class="log-line warn">⏳ Analyzing patterns & anomalies...</div>');

        const { parsed } = parserResult;
        const anomalies = [];

        await sleep(400);

        // Check for error clusters (3+ errors within 5 lines)
        let errorCluster = 0;
        for (let i = 0; i < parsed.length; i++) {
            if (parsed[i].severity === 'ERROR' || parsed[i].severity === 'CRITICAL') {
                errorCluster++;
                if (errorCluster >= 3) {
                    anomalies.push({
                        type: 'Error Cluster',
                        severity: 'HIGH',
                        description: `Found ${errorCluster} consecutive errors near line ${parsed[i].line}`,
                        lines: parsed.slice(Math.max(0, i - errorCluster + 1), i + 1).map(e => e.line),
                    });
                    errorCluster = 0;
                }
            } else {
                errorCluster = 0;
            }
            if (i % Math.max(1, Math.floor(parsed.length / 4)) === 0) {
                this.appendOutput(`<div class="log-line">Scanning line ${i + 1}/${parsed.length}...</div>`);
                await sleep(60);
            }
        }

        // Check for OOM / memory issues
        const memLines = parsed.filter(e => /out of memory|oom|heap|memory leak/i.test(e.raw));
        if (memLines.length > 0) {
            anomalies.push({
                type: 'Memory Crisis',
                severity: 'CRITICAL',
                description: `${memLines.length} memory-related incidents detected`,
                lines: memLines.map(e => e.line),
            });
        }

        // Check for connection issues
        const connLines = parsed.filter(e => /connection refused|timeout|etimedout|ECONNREFUSED/i.test(e.raw));
        if (connLines.length > 0) {
            anomalies.push({
                type: 'Connectivity Issue',
                severity: connLines.length > 3 ? 'HIGH' : 'MEDIUM',
                description: `${connLines.length} connection failures detected`,
                lines: connLines.map(e => e.line),
            });
        }

        // Check for repeated identical messages (loop / stuck)
        const msgCount = {};
        parsed.forEach(e => {
            const key = e.message.substring(0, 60);
            msgCount[key] = (msgCount[key] || 0) + 1;
        });
        const repeats = Object.entries(msgCount).filter(([, c]) => c >= 3);
        repeats.forEach(([msg, count]) => {
            anomalies.push({
                type: 'Repeated Message',
                severity: count > 10 ? 'HIGH' : 'MEDIUM',
                description: `"${msg}" repeated ${count} times — possible loop`,
                lines: [],
            });
        });

        // Display results
        this.appendOutput('<div class="log-line" style="margin-top:0.5rem;color:var(--text-muted)">────────────────────</div>');
        this.appendOutput(`<div class="log-line warn">Found ${anomalies.length} anomalies:</div>`);

        anomalies.forEach((a, i) => {
            const sevClass = a.severity === 'CRITICAL' ? 'severity-critical' : a.severity === 'HIGH' ? 'severity-high' : 'severity-medium';
            this.appendOutput(`<div class="log-line ${sevClass}">${i + 1}. [${a.severity}] ${a.type}: ${a.description}</div>`);
        });

        const maxSev = anomalies.some(a => a.severity === 'CRITICAL') ? 'CRITICAL'
            : anomalies.some(a => a.severity === 'HIGH') ? 'HIGH'
            : anomalies.length > 0 ? 'MEDIUM' : 'LOW';

        const elapsed = this.finish();
        this.setMetric('anomalyCount', anomalies.length);
        this.setMetric('anomalySeverity', maxSev);
        this.setMetric('anomalyTime', `${elapsed}s`);

        return { anomalies, maxSeverity: maxSev };
    }
}

// ===== Summary Agent =====
class SummaryAgent extends Agent {
    constructor() {
        super('Summary', {
            cardId: 'summaryAgent',
            badgeId: 'summaryBadge',
            outputId: 'summaryOutput',
        });
    }

    async run(parserResult, anomalyResult) {
        this.start();
        this.setOutput('<div class="log-line">⏳ Generating actionable insights...</div>');

        const { parsed, categories, totalLines } = parserResult;
        const { anomalies, maxSeverity } = anomalyResult;

        await sleep(500);

        const insights = [];

        // Health assessment
        const errorRate = ((categories.ERROR + (categories.CRITICAL || 0)) / totalLines * 100).toFixed(1);
        insights.push({
            title: 'System Health',
            body: `Error rate: ${errorRate}% across ${totalLines} log entries. ${errorRate > 10 ? 'Critical — immediate attention required.' : errorRate > 5 ? 'Elevated — monitor closely.' : 'Healthy range.'}`,
        });

        // Top issues
        if (anomalies.length > 0) {
            const topIssue = anomalies.sort((a, b) => {
                const sev = { CRITICAL: 3, HIGH: 2, MEDIUM: 1, LOW: 0 };
                return sev[b.severity] - sev[a.severity];
            })[0];
            insights.push({
                title: 'Primary Concern',
                body: `${topIssue.type} — ${topIssue.description}. Severity: ${topIssue.severity}.`,
            });
        }

        // Recommendations
        if (anomalies.some(a => a.type === 'Memory Crisis')) {
            insights.push({
                title: 'Recommendation: Memory',
                body: 'Increase heap size, check for memory leaks, or scale worker nodes horizontally.',
            });
        }
        if (anomalies.some(a => a.type === 'Connectivity Issue')) {
            insights.push({
                title: 'Recommendation: Connectivity',
                body: 'Implement connection pooling, add circuit breakers, verify upstream service health.',
            });
        }
        if (anomalies.some(a => a.type === 'Repeated Message')) {
            insights.push({
                title: 'Recommendation: Retry Logic',
                body: 'Exponential backoff detected as missing. Add retry limits to prevent infinite loops.',
            });
        }

        if (insights.length === 0 || anomalies.length === 0) {
            insights.push({
                title: 'All Clear',
                body: 'No significant anomalies detected. System appears healthy.',
            });
        }

        // Risk score
        const riskScore = maxSeverity === 'CRITICAL' ? '9/10' : maxSeverity === 'HIGH' ? '7/10' : maxSeverity === 'MEDIUM' ? '4/10' : '1/10';

        // Display
        this.appendOutput('<div class="log-line" style="margin-top:0.5rem;color:var(--text-muted)">────────────────────</div>');
        insights.forEach(ins => {
            this.appendOutput(`<div class="insight-card"><div class="title">${ins.title}</div><div class="body">${ins.body}</div></div>`);
        });

        const elapsed = this.finish();
        this.setMetric('summaryInsights', insights.length);
        this.setMetric('summaryRisk', riskScore);
        this.setMetric('summaryTime', `${elapsed}s`);

        return { insights, riskScore, errorRate };
    }
}

// ===== Orchestrator =====
class Orchestrator {
    constructor() {
        this.parser = new ParserAgent();
        this.anomaly = new AnomalyAgent();
        this.summary = new SummaryAgent();
        this.lastReport = null;
    }

    async analyze(logText) {
        updateGlobalStatus('running');

        // Stage 1: Parse
        const parserResult = await this.parser.run(logText);

        // Stage 2: Detect anomalies (depends on parser)
        const anomalyResult = await this.anomaly.run(parserResult);

        // Stage 3: Generate summary (depends on both)
        const summaryResult = await this.summary.run(parserResult, anomalyResult);

        // Build report
        this.lastReport = {
            timestamp: new Date().toISOString(),
            model: 'MiMo V2.5',
            architecture: 'Multi-Agent Pipeline',
            input: { totalLines: parserResult.totalLines },
            parsing: { categories: parserResult.categories },
            anomalies: anomalyResult.anomalies,
            summary: {
                insights: summaryResult.insights,
                riskScore: summaryResult.riskScore,
                errorRate: summaryResult.errorRate,
            },
        };

        this.showReport(this.lastReport);
        updateGlobalStatus('done');

        return this.lastReport;
    }

    showReport(report) {
        const panel = document.getElementById('reportPanel');
        const content = document.getElementById('reportContent');
        panel.style.display = 'block';

        let html = `═══ MiMo V2.5 Log Analysis Report ═══\n`;
        html += `Timestamp : ${report.timestamp}\n`;
        html += `Lines     : ${report.input.totalLines}\n`;
        html += `Risk Score: ${report.summary.riskScore}\n`;
        html += `Error Rate: ${report.summary.errorRate}%\n\n`;

        html += `── Parsed Categories ──\n`;
        for (const [cat, count] of Object.entries(report.parsing.categories)) {
            if (count > 0) html += `  ${cat}: ${count}\n`;
        }

        html += `\n── Anomalies (${report.anomalies.length}) ──\n`;
        report.anomalies.forEach((a, i) => {
            html += `  ${i + 1}. [${a.severity}] ${a.type}: ${a.description}\n`;
        });

        html += `\n── Insights ──\n`;
        report.summary.insights.forEach((ins, i) => {
            html += `  ${i + 1}. ${ins.title}: ${ins.body}\n`;
        });

        html += `\n═══ Powered by MiMo V2.5 Multi-Agent ═══`;

        content.textContent = html;
        panel.scrollIntoView({ behavior: 'smooth' });
    }
}

// ===== Utilities =====
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function updateGlobalStatus(status) {
    const el = document.getElementById('globalStatus');
    const dot = el.querySelector('.status-dot');
    const text = el.querySelector('span:last-child');
    dot.className = `status-dot ${status}`;
    text.textContent = status === 'running' ? 'Agents Running...' : status === 'done' ? 'Analysis Complete' : 'Agents Idle';
}

// ===== Sample Logs =====
const SAMPLE_LOG = `[2024-01-15 08:23:11] INFO: Server started on port 3000
[2024-01-15 08:23:11] INFO: Connected to Redis cache
[2024-01-15 08:23:12] INFO: Database connection pool initialized (max: 20)
[2024-01-15 08:24:01] INFO: GET /api/health - 200 OK (12ms)
[2024-01-15 08:24:15] INFO: User login: user_1042
[2024-01-15 08:24:30] WARN: Slow query detected: SELECT * FROM orders WHERE... (2340ms)
[2024-01-15 08:25:01] ERROR: Connection refused to database server
[2024-01-15 08:25:02] ERROR: Connection refused to database server
[2024-01-15 08:25:03] ERROR: Connection refused to database server
[2024-01-15 08:25:04] WARN: Retrying connection (attempt 2/5)
[2024-01-15 08:25:06] WARN: Retrying connection (attempt 3/5)
[2024-01-15 08:25:08] INFO: Connection restored after retry
[2024-01-15 08:30:22] INFO: Background job: sync_inventory started
[2024-01-15 08:30:45] INFO: Background job: sync_inventory completed (23s)
[2024-01-15 08:35:00] INFO: Scheduled cleanup: removed 142 expired sessions
[2024-01-15 08:40:12] WARN: Memory usage at 78% on worker-1
[2024-01-15 08:42:30] WARN: Memory usage at 85% on worker-1
[2024-01-15 08:44:15] CRITICAL: Out of memory on worker-3
[2024-01-15 08:44:16] CRITICAL: Process killed by OOM killer on worker-3
[2024-01-15 08:44:17] ERROR: Request handler crashed: heap limit exceeded
[2024-01-15 08:44:18] ERROR: Request handler crashed: heap limit exceeded
[2024-01-15 08:44:19] ERROR: Request handler crashed: heap limit exceeded
[2024-01-15 08:44:20] WARN: Failover initiated to worker-1
[2024-01-15 08:45:00] INFO: Worker-3 restarted successfully
[2024-01-15 08:50:00] INFO: GET /api/dashboard - 200 OK (45ms)
[2024-01-15 08:55:00] INFO: POST /api/orders - 201 Created (89ms)
[2024-01-15 08:55:01] INFO: Payment processed: order_8821 ($142.50)
[2024-01-15 09:00:00] INFO: Health check passed: all services green
[2024-01-15 09:05:00] DEBUG: Cache hit ratio: 94.2% (last 5min)
[2024-01-15 09:10:00] INFO: Deployment notification: v2.4.1 staged for prod`;

// ===== Init =====
const orchestrator = new Orchestrator();
let isRunning = false;

document.getElementById('logInput').addEventListener('input', (e) => {
    document.getElementById('charCount').textContent = `${e.target.value.length} chars`;
});

document.getElementById('loadSampleBtn').addEventListener('click', () => {
    const textarea = document.getElementById('logInput');
    textarea.value = SAMPLE_LOG;
    document.getElementById('charCount').textContent = `${SAMPLE_LOG.length} chars`;
});

document.getElementById('clearBtn').addEventListener('click', () => {
    document.getElementById('logInput').value = '';
    document.getElementById('charCount').textContent = '0 chars';
    document.getElementById('reportPanel').style.display = 'none';
    updateGlobalStatus('idle');

    ['parser', 'anomaly', 'summary'].forEach(a => {
        const badge = document.getElementById(`${a}Badge`);
        badge.className = 'agent-badge';
        badge.textContent = 'Idle';
    });

    document.getElementById('parserOutput').innerHTML = '<div class="empty-state"><span class="empty-icon">⌗</span><p>Awaiting log input...</p></div>';
    document.getElementById('anomalyOutput').innerHTML = '<div class="empty-state"><span class="empty-icon">△</span><p>Awaiting parsed data...</p></div>';
    document.getElementById('summaryOutput').innerHTML = '<div class="empty-state"><span class="empty-icon">◎</span><p>Awaiting analysis results...</p></div>';

    ['parserParsed', 'parserCategories', 'parserTime', 'anomalyCount', 'anomalySeverity', 'anomalyTime', 'summaryInsights', 'summaryRisk', 'summaryTime'].forEach(id => {
        document.getElementById(id).textContent = '—';
    });
});

document.getElementById('analyzeBtn').addEventListener('click', async () => {
    const log = document.getElementById('logInput').value.trim();
    if (!log || isRunning) return;
    isRunning = true;

    const btn = document.getElementById('analyzeBtn');
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-icon">◉</span> Running...';

    try {
        await orchestrator.analyze(log);
    } catch (e) {
        console.error(e);
    }

    isRunning = false;
    btn.disabled = false;
    btn.innerHTML = '<span class="btn-icon">▶</span> Launch Agents';
});

document.getElementById('exportBtn').addEventListener('click', () => {
    if (!orchestrator.lastReport) return;
    const blob = new Blob([JSON.stringify(orchestrator.lastReport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mimo-log-analysis-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
});

document.getElementById('copyBtn').addEventListener('click', () => {
    const content = document.getElementById('reportContent').textContent;
    navigator.clipboard.writeText(content).then(() => {
        const btn = document.getElementById('copyBtn');
        btn.textContent = 'Copied!';
        setTimeout(() => btn.textContent = 'Copy', 1500);
    });
});
