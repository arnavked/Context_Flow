import { GoogleGenAI } from '@google/genai'
import { env } from '../config/env.js'

// Changing the model or size makes stored vectors incomparable: clear KnowledgeChunk.embedding if you do.
const MODEL = 'gemini-embedding-2'
const DIMENSIONS = 768 // matches the vector(768) column

/** Off unless asked for, because indexing sends document text to Google. */
export const semanticEnabled = () => env.SEMANTIC_SEARCH === 'true' && !!env.GEMINI_API_KEY

// This model takes its task as a text prefix, not as a taskType setting.
export const documentText = (title: string, content: string) => `title: ${title} | text: ${content}`
export const queryText = (query: string) => `task: search result | query: ${query}`

export async function embed(texts: string[]): Promise<number[][]> {
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY! })
  // One content object per text: a plain list of strings would be merged into a single vector.
  const response = await ai.models.embedContent({ model: MODEL, contents: texts.map(text => ({ parts: [{ text }] })), config: { outputDimensionality: DIMENSIONS } })
  const vectors = (response.embeddings ?? []).map(item => item.values ?? [])
  if (vectors.length !== texts.length || vectors.some(vector => vector.length !== DIMENSIONS)) throw new Error('Unexpected embedding response')
  return vectors
}
