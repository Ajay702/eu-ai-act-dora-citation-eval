/**
 * Generic MCP adapter: asks every question through any MCP server's research tool and turns the
 * reply into a scorable answer. The server owner runs this with their own credentials; the harness
 * never logs in anywhere by itself.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { normalizeAnswer, type RawAnswer } from '../../core/normalize-answer.ts'
import type { Answer, Question } from '../../core/types.ts'

export interface McpConfig {
  name: string
  transport: 'stdio' | 'http'
  /** stdio */
  command?: string
  args?: string[]
  /** http (Streamable HTTP) */
  url?: string
  headers?: Record<string, string>
  /** Tool to call and its arguments; "{{question}}" is replaced with the question text. */
  tool: string
  arguments: Record<string, unknown>
  concurrency?: number
  timeoutMs?: number
}

/** Replaces ${ENV_VAR} placeholders so tokens never live in the config file. */
function env(s: string): string {
  return s.replace(/\$\{([A-Z0-9_]+)\}/g, (_, k: string) => {
    const v = process.env[k]
    if (!v) throw new Error(`Environment variable ${k} is not set (referenced in MCP config)`)
    return v
  })
}

function fill(v: unknown, question: string): unknown {
  if (typeof v === 'string') return v.replaceAll('{{question}}', question)
  if (Array.isArray(v)) return v.map((x) => fill(x, question))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x, question)]))
  return v
}

interface ToolResult {
  content?: { type: string; text?: string }[]
  structuredContent?: unknown
  isError?: boolean
}

function toRaw(res: ToolResult): RawAnswer {
  const sc = res.structuredContent as RawAnswer | undefined
  if (sc && (sc.answer || sc.text)) return sc
  const text = (res.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('\n').trim()
  try {
    const j = JSON.parse(text) as RawAnswer
    if (j && (j.answer || j.text)) return j
  } catch {
    /* prose answer */
  }
  return { answer: text }
}

export async function collectFromMcp(cfg: McpConfig, questions: Question[], onProgress?: (done: number, total: number, q: Question) => void): Promise<Answer[]> {
  const transport =
    cfg.transport === 'http'
      ? new StreamableHTTPClientTransport(new URL(env(cfg.url ?? '')), {
          requestInit: { headers: Object.fromEntries(Object.entries(cfg.headers ?? {}).map(([k, v]) => [k, env(v)])) },
        })
      : new StdioClientTransport({ command: cfg.command ?? 'node', args: (cfg.args ?? []).map(env), stderr: 'ignore' })

  const client = new Client({ name: 'citecheck-eu-eval', version: '0.1.0' })
  await client.connect(transport)
  const tools = await client.listTools()
  if (!tools.tools.some((t) => t.name === cfg.tool)) {
    await client.close()
    throw new Error(`Tool "${cfg.tool}" not found. Server offers: ${tools.tools.map((t) => t.name).join(', ')}`)
  }

  const answers: Answer[] = new Array(questions.length)
  let next = 0
  let done = 0
  const worker = async () => {
    while (next < questions.length) {
      const i = next++
      const q = questions[i]
      const t0 = Date.now()
      try {
        const res = (await client.callTool({ name: cfg.tool, arguments: fill(cfg.arguments, q.question) as Record<string, unknown> }, undefined, {
          timeout: cfg.timeoutMs ?? 60_000,
        })) as ToolResult
        const raw = res.isError ? { answer: '', abstained: true } : toRaw(res)
        answers[i] = normalizeAnswer({ ...raw, id: q.id, latencyMs: Date.now() - t0 }, q)
      } catch (e) {
        answers[i] = { id: q.id, answer: `ERROR: ${(e as Error).message}`, citations: [], abstained: true, latencyMs: Date.now() - t0 }
      }
      onProgress?.(++done, questions.length, q)
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, cfg.concurrency ?? 2) }, worker))
  await client.close()
  return answers
}
