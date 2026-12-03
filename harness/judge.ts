/**
 * Optional LLM entailment judge (off by default; the eval is fully deterministic without it).
 * It only runs on answers that already passed the deterministic checks, and can only downgrade them:
 * "the article exists and contains the anchor words, but does it actually say what the answer claims?"
 *
 *   ANTHROPIC_API_KEY=... JUDGE_MODEL=claude-sonnet-4-5 npm run eval -- --judge anthropic
 */
import type { QuestionResult } from '../core/types.ts'

const PROMPT = (claim: string, law: string) => `You are checking a legal research answer against the law it cites.

CITED LAW (verbatim from EUR-Lex):
"""
${law}
"""

ANSWER:
"""
${claim}
"""

Does the cited law, on its own, support every legal claim in the answer? Ignore style. Reply with JSON only:
{"entailed": true|false, "rationale": "<one sentence>"}`

export async function applyLlmJudge(results: QuestionResult[], log: (s: string) => void): Promise<string> {
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) throw new Error('--judge anthropic needs ANTHROPIC_API_KEY')
  const model = process.env.JUDGE_MODEL ?? 'claude-sonnet-4-5'
  for (const r of results) {
    if (r.support.verdict !== 'pass') continue
    const law = r.support.checks.map((c) => `${c.label}:\n${c.text.join('\n')}`).join('\n\n')
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 200, messages: [{ role: 'user', content: PROMPT(r.answer.answer, law) }] }),
    })
    if (!res.ok) throw new Error(`Judge call failed: HTTP ${res.status} ${await res.text()}`)
    const body = (await res.json()) as { content: { type: string; text?: string }[] }
    const text = body.content.map((c) => c.text ?? '').join('')
    const m = /\{[\s\S]*\}/.exec(text)
    const verdict = m ? (JSON.parse(m[0]) as { entailed: boolean; rationale: string }) : { entailed: true, rationale: 'Unparseable judge reply; kept deterministic verdict.' }
    r.support.judge = verdict
    if (!verdict.entailed) {
      r.support.verdict = 'fail'
      r.support.reason = `LLM judge: the cited text does not support the claim. ${verdict.rationale}`
    }
    log(`  judge ${r.question.id}: ${verdict.entailed ? 'entailed' : 'NOT entailed'}`)
  }
  return `deterministic + LLM judge (${model})`
}
