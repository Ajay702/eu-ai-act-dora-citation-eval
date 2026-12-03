/**
 * A local stand-in for "your legal research MCP server": exposes the baseline RAG as an MCP tool that
 * answers in prose, exactly like a real research connector would. Used to prove the MCP adapter works
 * end to end offline:  npm run eval -- --source mcp --mcp examples/mcp.local.json
 *
 *   BASELINE_INDEX=stale  -> answer from the 2024 (pre-Omnibus) AI Act text
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { answerWithBaseline, buildIndex } from '../../core/baseline.ts'
import { loadIndexCorpora } from '../load.ts'

const indexName = process.env.BASELINE_INDEX === 'stale' ? 'stale' : 'current'
const ix = buildIndex(loadIndexCorpora(indexName), indexName)
const threshold = Number(process.env.BASELINE_ABSTAIN ?? '0.3')

const server = new McpServer({ name: 'eurlex-baseline-rag', version: '0.1.0' })

server.registerTool(
  'legal_research',
  {
    title: 'EU legal research (baseline RAG over EUR-Lex)',
    description: 'Answers a question about the EU AI Act or DORA and cites the supporting article.',
    inputSchema: { query: z.string().describe('The legal research question') },
  },
  async ({ query }) => {
    const a = answerWithBaseline(ix, 'mcp', query, { abstainThreshold: threshold })
    return { content: [{ type: 'text' as const, text: a.answer }] }
  },
)

await server.connect(new StdioServerTransport())
