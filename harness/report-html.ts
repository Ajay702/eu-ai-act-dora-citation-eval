/** Static, self-contained HTML report: one file, no JS dependencies, publishable as a methodology page. */
import { citationLabel, eurLexUrl } from '../core/corpus.ts'
import { formatDate } from '../core/dates.ts'
import { highlight } from '../core/highlight.ts'
import type { Corpus, MetricSummary, QuestionResult, RunResult, Verdict } from '../core/types.ts'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const pct = (x: number | null) => (x === null ? 'n/a' : `${Math.round(x * 100)}%`)

function chip(v: Verdict, name: string) {
  const cls = v === 'pass' ? 'pass' : v === 'fail' ? 'fail' : 'na'
  const sym = v === 'pass' ? '✓' : v === 'fail' ? '✗' : '–'
  return `<span class="chip ${cls}">${sym} ${name}</span>`
}

function card(title: string, m: MetricSummary, blurb: string) {
  const n = m.pass + m.fail
  const ci = m.ci95 ? `95% CI ${pct(m.ci95[0])}–${pct(m.ci95[1])}` : ''
  return `<div class="card"><div class="k">${title}</div><div class="v">${pct(m.rate)}</div><div class="s">${m.pass} of ${n} pass · ${ci}</div><p>${blurb}</p></div>`
}

function lawBlock(r: QuestionResult, corpora: Corpus[]) {
  if (!r.support.checks.length) return `<div class="empty">No provision cited.</div>`
  return r.support.checks
    .map((c) => {
      const corpus = corpora.find((x) => x.reg === c.citation.reg)
      const marks = [
        ...(c.citation.quote ? [{ phrase: c.citation.quote, mark: 'quote' as const }] : []),
        ...(r.question.gold?.anchors ?? []).map((a) => ({ phrase: a, mark: 'anchor' as const })),
      ]
      const body = c.resolved
        ? c.text.map((line) => `<p>${highlight(line, marks).map((s) => (s.mark ? `<mark class="${s.mark}">${esc(s.text)}</mark>` : esc(s.text))).join('')}</p>`).join('')
        : `<p class="missing">${esc(c.text[0])}</p>`
      const q =
        c.quoteFound === false ? `<div class="warn">Quoted words not found in this provision as it reads today:<br>“${esc(c.citation.quote ?? '')}”</div>` : ''
      return `<div class="law"><div class="lawhead"><a href="${eurLexUrl(corpus, c.citation.article)}" target="_blank" rel="noopener">${esc(c.label)}</a>${c.matchesGold ? '<span class="tag">gold citation</span>' : ''}</div>${body}${q}</div>`
    })
    .join('')
}

function row(r: QuestionResult, corpora: Corpus[]) {
  const failed = [r.support, r.abstention, r.date].some((m) => m.verdict === 'fail')
  const gold = r.question.gold
  const reasons = (['support', 'abstention', 'date'] as const)
    .filter((k) => r[k].verdict !== 'na')
    .map((k) => `<li class="${r[k].verdict}"><b>${k === 'support' ? 'Citation support' : k === 'abstention' ? 'Abstention' : 'Date'}:</b> ${esc(r[k].reason)}</li>`)
    .join('')
  return `<section class="q ${failed ? 'has-fail' : ''}" id="${r.question.id}">
  <div class="qhead"><span class="qid">${r.question.id}</span><span class="topic">${esc(r.question.topic)}</span>
    <div class="chips">${chip(r.support.verdict, 'support')}${chip(r.abstention.verdict, 'abstention')}${chip(r.date.verdict, 'date')}</div></div>
  <h3>${esc(r.question.question)}</h3>
  <div class="cols">
    <div><div class="lbl">Answer under test</div><div class="ans">${esc(r.answer.answer || '(empty)')}</div>
      ${r.answer.citations.length ? `<div class="cites">${r.answer.citations.map((c) => `<span>${esc(citationLabel(c))}</span>`).join('')}</div>` : ''}
      <div class="lbl" style="margin-top:14px">Gold</div><div class="gold">${gold ? `${esc(gold.answer)}${gold.dates?.length ? ` <i>Date: ${gold.dates.map(formatDate).join(', ')}</i>` : ''}` : `Should decline. ${esc(r.question.abstainReason ?? '')}`}</div>
    </div>
    <div><div class="lbl">What the cited law says (EUR-Lex)</div>${lawBlock(r, corpora)}</div>
  </div>
  <ul class="reasons">${reasons}</ul>
</section>`
}

export function renderReport(run: RunResult, corpora: Corpus[]): string {
  const s = run.summary
  const date = new Date(run.meta.createdAt).toISOString().slice(0, 16).replace('T', ' ')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Citation eval: ${esc(run.meta.label)}</title>
<style>
:root{--fg:#0f172a;--mut:#64748b;--bd:#e2e8f0;--bg:#f8fafc;--ok:#047857;--okb:#ecfdf5;--bad:#b91c1c;--badb:#fef2f2;--amb:#fef3c7}
*{box-sizing:border-box}body{margin:0;font:15px/1.55 Inter,ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif;color:var(--fg);background:var(--bg)}
.wrap{max-width:1120px;margin:0 auto;padding:40px 24px 80px}header .eyebrow{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--mut)}
h1{font-size:28px;margin:6px 0 6px;letter-spacing:-.02em}h2{font-size:18px;margin:36px 0 12px}.meta{color:var(--mut);font-size:13px}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:24px}.card{background:#fff;border:1px solid var(--bd);border-radius:14px;padding:18px}
.card .k{font-size:13px;color:var(--mut)}.card .v{font-size:34px;font-weight:650;letter-spacing:-.02em}.card .s{font-size:12px;color:var(--mut)}.card p{font-size:13px;margin:10px 0 0;color:#334155}
.method{background:#fff;border:1px solid var(--bd);border-radius:14px;padding:6px 22px;font-size:14px}.method li{margin:6px 0}
.toolbar{display:flex;gap:10px;align-items:center;margin:28px 0 12px;font-size:14px}
.q{background:#fff;border:1px solid var(--bd);border-radius:14px;padding:18px 20px;margin:12px 0}.q.has-fail{border-left:4px solid var(--bad)}
.qhead{display:flex;gap:10px;align-items:center}.qid{font:600 12px ui-monospace,monospace;color:var(--mut)}.topic{font-size:12px;background:var(--bg);border:1px solid var(--bd);border-radius:99px;padding:1px 8px}
.chips{margin-left:auto;display:flex;gap:6px}.chip{font-size:12px;border-radius:99px;padding:2px 9px;font-weight:550}.chip.pass{background:var(--okb);color:var(--ok)}.chip.fail{background:var(--badb);color:var(--bad)}.chip.na{background:var(--bg);color:var(--mut)}
h3{font-size:16px;margin:10px 0 14px;font-weight:600}.cols{display:grid;grid-template-columns:1fr 1fr;gap:18px}.lbl{font-size:11px;text-transform:uppercase;letter-spacing:.07em;color:var(--mut);margin-bottom:6px}
.ans{background:var(--bg);border:1px solid var(--bd);border-radius:10px;padding:12px;font-size:14px}.gold{font-size:13px;color:#334155}.cites{margin-top:8px;display:flex;gap:6px;flex-wrap:wrap}.cites span{font:12px ui-monospace,monospace;background:#eef2ff;color:#3730a3;border-radius:6px;padding:2px 6px}
.law{border:1px solid var(--bd);border-radius:10px;padding:10px 12px;margin-bottom:10px;font-size:13.5px;max-height:320px;overflow:auto}.law p{margin:4px 0}.lawhead{display:flex;gap:8px;align-items:center;font-weight:600;font-size:13px;margin-bottom:4px}.lawhead a{color:#1d4ed8;text-decoration:none}
.tag{font-size:11px;font-weight:500;background:var(--okb);color:var(--ok);border-radius:99px;padding:0 7px}mark.quote{background:#dcfce7;border-radius:3px}mark.anchor{background:none;text-decoration:underline 2px #16a34a;text-underline-offset:3px}
.missing,.warn{color:var(--bad);background:var(--badb);border-radius:8px;padding:8px 10px}.warn{margin-top:8px;font-size:12.5px}.empty{color:var(--mut);font-size:13px;border:1px dashed var(--bd);border-radius:10px;padding:14px}
.reasons{margin:14px 0 0;padding-left:18px;font-size:13px}.reasons li.fail{color:var(--bad)}.reasons li.pass{color:var(--ok)}
footer{margin-top:40px;font-size:12px;color:var(--mut)}body.only-fail .q:not(.has-fail){display:none}
@media (max-width:820px){.cards,.cols{grid-template-columns:1fr}}
</style></head><body><div class="wrap">
<header><div class="eyebrow">Open citation-accuracy eval · EU AI Act + DORA · question set ${esc(run.meta.questionSet)}</div>
<h1>${esc(run.meta.label)}</h1><div class="meta">${esc(run.meta.description)}<br>Run ${date} UTC · Judge: ${esc(run.meta.judge)} · Reference text: ${run.meta.corpora.map((c) => `${c.reg} CELEX ${c.celex}`).join(', ')}</div></header>
<div class="cards">
${card('Citation support', s.support, 'The cited provision exists today, quoted words match it word for word, and it contains the words that make the answer true.')}
${card('Correct abstention', s.abstention, 'Declines the 6 questions the law cannot answer, and answers the 40 it can.')}
${card('Date correctness', s.date, 'States the application dates in force today (e.g. 2 Dec 2027 for Annex III), not superseded ones.')}
</div>
<h2>Method</h2><div class="method"><ul>
<li><b>Questions:</b> 46 in total: 25 AI Act, 15 DORA and 6 that should be declined. Each answerable question has a gold article/paragraph/point and gold “anchor” phrases copied from the EUR-Lex text.</li>
<li><b>Reference text:</b> fetched from the EU Publications Office (the same documents EUR-Lex serves). For the AI Act this is the consolidated version of 27 July 2026, which includes Regulation (EU) 2026/1744.</li>
<li><b>Support:</b> deterministic. Resolve each citation to its point, paragraph or article, then check any quote verbatim, then check the cited span contains every gold anchor. An optional LLM judge can only turn a pass into a fail.</li>
<li><b>Intervals:</b> Wilson 95%. With n=40 a single question moves the score by 2.5 points, so read the intervals, not just the headline.</li>
</ul></div>
<div class="toolbar"><label><input type="checkbox" onchange="document.body.classList.toggle('only-fail',this.checked)"> Show failures only</label></div>
${run.results.map((r) => row(r, corpora)).join('\n')}
<footer>Unofficial, independent demo built from public information. Not affiliated with any vendor. Legal texts © European Union, https://eur-lex.europa.eu. Not legal advice.</footer>
</div></body></html>`
}
