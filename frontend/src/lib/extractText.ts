/** Reads the text of an uploaded file in the browser. The PDF and Word readers load only when needed. */

export type SourceType = 'TXT' | 'MARKDOWN' | 'CSV' | 'JSON' | 'PDF' | 'DOCX'

export const acceptedFiles = '.txt,.md,.markdown,.csv,.json,.pdf,.docx'

const types: Record<string, SourceType> = { txt: 'TXT', md: 'MARKDOWN', markdown: 'MARKDOWN', csv: 'CSV', json: 'JSON', pdf: 'PDF', docx: 'DOCX' }

export function sourceTypeOf(fileName: string): SourceType | null {
  return types[fileName.split('.').pop()?.toLowerCase() ?? ''] ?? null
}

async function read(file: File, type: SourceType) {
  if (type === 'PDF') {
    const { extractText: pdfText, getDocumentProxy } = await import('unpdf')
    const { text } = await pdfText(await getDocumentProxy(new Uint8Array(await file.arrayBuffer())), { mergePages: false })
    return text.join('\n\n')
  }
  if (type === 'DOCX') {
    const mammoth = await import('mammoth')
    const { value } = await (mammoth.default ?? mammoth).extractRawText({ arrayBuffer: await file.arrayBuffer() })
    return value
  }
  return file.text()
}

/** Throws an Error with a message that can be shown to the person uploading. */
export async function extractText(file: File) {
  const sourceType = sourceTypeOf(file.name)
  if (!sourceType) throw new Error('Use a PDF, Word (.docx), TXT, Markdown, CSV or JSON file.')
  if (file.size > 20_000_000) throw new Error('This file is larger than 20 MB.')
  let text: string
  try {
    // The database cannot store NUL characters, which some PDFs contain.
    text = (await read(file, sourceType)).replaceAll('\u0000', '').trim()
  } catch {
    throw new Error('Could not read this file. It may be damaged or password protected.')
  }
  if (!text) throw new Error('No readable text found. Scanned pages and pictures are not read.')
  return { text, sourceType }
}
