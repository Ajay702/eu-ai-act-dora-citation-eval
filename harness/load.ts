import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Corpus, Question } from '../core/types.ts'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const DATA = join(ROOT, 'public', 'data')

export interface QuestionSet {
  id: string
  title: string
  questions: Question[]
}

export function loadJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, 'utf8')) as T
}

export function loadQuestions(): QuestionSet {
  return loadJson<QuestionSet>(join(DATA, 'questions.json'))
}

/** The reference texts the scorer checks against: always the current law. */
export function loadReferenceCorpora(): Corpus[] {
  return [loadJson<Corpus>(join(DATA, 'corpus-aia-current.json')), loadJson<Corpus>(join(DATA, 'corpus-dora.json'))]
}

/** Index used by the baseline RAG: current law, or a stale 2024 snapshot to show what the eval catches. */
export function loadIndexCorpora(index: 'current' | 'stale'): Corpus[] {
  const aia = index === 'stale' ? 'corpus-aia-2024.json' : 'corpus-aia-current.json'
  return [loadJson<Corpus>(join(DATA, aia)), loadJson<Corpus>(join(DATA, 'corpus-dora.json'))]
}
