// Talks to the public, keyless gateway from the browser. It is OpenAI
// compatible: POST /chat/completions with `stream: true` answers with
// server-sent events. The free models are limited per visitor IP address by the
// gateway itself.

import { API_URL, MAX_CONTEXT_MESSAGES, MAX_OUTPUT_TOKENS, SYSTEM_PROMPT, readsImages } from '../../shared/config'
import type { Attachment, Message } from '../../shared/types'

export class AiError extends Error {
  constructor(
    message: string,
    public status: number,
    public retryAfter?: number,
  ) {
    super(message)
  }
}

function parseRetry(value: string | null): number | undefined {
  if (!value) return undefined
  const seconds = Number(value)
  if (Number.isFinite(seconds) && seconds >= 0) return seconds
  const date = Date.parse(value)
  if (Number.isFinite(date)) return Math.max(0, Math.round((date - Date.now()) / 1000))
  return undefined
}

async function toAiError(response: Response): Promise<AiError> {
  let seconds = parseRetry(response.headers.get('retry-after'))
  let detail = ''
  try {
    const body = (await response.json()) as {
      error?: { message?: string }
      message?: string
      metadata?: { retry_after_seconds?: number }
    }
    detail = body.error?.message ?? body.message ?? ''
    if (seconds === undefined && typeof body.metadata?.retry_after_seconds === 'number') seconds = body.metadata.retry_after_seconds
  } catch {
    /* no JSON body */
  }
  const status = response.status
  if (status === 429) {
    const wait = seconds !== undefined ? Math.max(1, Math.ceil(seconds)) : null
    return new AiError(
      wait ? `The free models are busy for your network. Try again in ${wait} second${wait === 1 ? '' : 's'}.` : 'The free models are busy for your network. Try again in a moment.',
      status,
      seconds,
    )
  }
  if (status === 404) return new AiError('This model is not available right now. Pick another model.', status)
  if (status === 502 || status === 503) return new AiError('This model is busy right now. Try again, or pick another model.', status)
  if (status === 400) return new AiError('The model refused this request. Try again, or pick another model.', status)
  const short = detail.replace(/\s+/g, ' ').trim().slice(0, 140)
  return new AiError(short ? `The model could not answer (${status}): ${short}` : `The model could not answer (${status}). Try again.`, status)
}

export type StreamOptions = {
  model: string
  /** History in order, without the system prompt. */
  messages: Pick<Message, 'role' | 'content' | 'attachments'>[]
  signal: AbortSignal
  onDelta: (text: string) => void
  /** The model is sending reasoning tokens before its answer. */
  onReasoning?: () => void
}

/**
 * Sends one request and calls `onDelta` for each piece of the reply. Resolves
 * with the full reply text when the stream ends. Throws AiError when the
 * request is refused or the stream reports an error.
 */
type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }

/** Text files become one text block each. */
function fileBlocks(attachments: Attachment[]): string {
  return attachments
    .filter((a) => a.kind === 'text')
    .map((a) => `Attached file "${a.name}":\n\`\`\`\n${a.data}\n\`\`\`${a.truncated ? '\n(The file is long. Only the start is included.)' : ''}`)
    .join('\n\n')
}

/** One history message in the shape the gateway expects. */
function toWire(message: Pick<Message, 'role' | 'content' | 'attachments'>): { role: string; content: string | Part[] } {
  const attachments = message.attachments ?? []
  const text = [message.content, fileBlocks(attachments)].filter(Boolean).join('\n\n')
  const images = attachments.filter((a) => a.kind === 'image')
  if (images.length > 0 && message.role === 'user') {
    return {
      role: message.role,
      content: [
        { type: 'text', text: text || 'Look at the attached picture.' },
        ...images.map((a): Part => ({ type: 'image_url', image_url: { url: a.data } })),
      ],
    }
  }
  return { role: message.role, content: text }
}

export async function streamReply({ model, messages, signal, onDelta, onReasoning }: StreamOptions): Promise<string> {
  const recent = messages.slice(-MAX_CONTEXT_MESSAGES)
  const hasImages = recent.some((m) => m.attachments?.some((a) => a.kind === 'image'))
  if (hasImages && !readsImages(model)) {
    throw new AiError('This model cannot read pictures. Pick a model that reads pictures, or remove the picture.', 400)
  }
  const history = recent.map(toWire)
  let response: Response
  try {
    response = await fetch(`${API_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...history],
        stream: true,
        max_tokens: MAX_OUTPUT_TOKENS,
      }),
      signal,
    })
  } catch (error) {
    if (signal.aborted) throw error
    throw new AiError('Could not reach the AI service. Check your connection and try again.', 0)
  }
  if (!response.ok) throw await toAiError(response)

  let text = ''

  const takeChunk = (payload: unknown) => {
    const data = payload as {
      error?: { message?: string }
      choices?: { delta?: { content?: string | null; reasoning?: string | null }; message?: { content?: string | null } }[]
    }
    if (data.error?.message) throw new AiError(data.error.message, 500)
    const choice = data.choices?.[0]
    const content = choice?.delta?.content
    if (typeof content === 'string' && content) {
      text += content
      onDelta(content)
    } else if (typeof choice?.delta?.reasoning === 'string' && choice.delta.reasoning) {
      onReasoning?.()
    }
  }

  // Some gateways ignore `stream: true` and answer with one JSON body.
  const type = response.headers.get('content-type') ?? ''
  if (type.includes('application/json')) {
    takeChunk(await response.json())
    return text
  }
  if (!response.body) return text

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  const handleLine = (line: string) => {
    if (!line.startsWith('data:')) return
    const raw = line.slice(5).trim()
    if (!raw || raw === '[DONE]') return
    try {
      takeChunk(JSON.parse(raw))
    } catch (error) {
      if (error instanceof AiError) throw error
      /* keep reading: one malformed chunk must not end the reply */
    }
  }
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += value
      let end: number
      while ((end = buffer.indexOf('\n')) !== -1) {
        handleLine(buffer.slice(0, end).replace(/\r$/, ''))
        buffer = buffer.slice(end + 1)
      }
    }
    if (buffer.trim()) handleLine(buffer.trim())
  } finally {
    reader.releaseLock()
  }
  return text
}
