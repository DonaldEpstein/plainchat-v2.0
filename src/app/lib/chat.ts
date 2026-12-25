// The reply currently being generated, held outside React so it survives the
// move from "/" to "/c/:id" when a first message creates its conversation.
// There is at most one turn at a time. When the turn ends, the reply is saved
// to the browser store; a stopped reply keeps its partial text.

import { useSyncExternalStore } from 'react'

import { MAX_CONTEXT_MESSAGES } from '../../shared/config'
import type { Attachment, Conversation } from '../../shared/types'
import { AiError, streamReply } from './ai'
import { addMessage, createConversation, dropLastReply, findConversation, newMessage } from './store'

export type Turn = {
  conversationId: string
  text: string
  status: 'waiting' | 'thinking' | 'streaming' | 'error'
  error: string | null
  stop(): void
}

let turn: Turn | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())
const set = (next: Turn | null) => {
  turn = next
  emit()
}

export function useTurn(): Turn | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => turn,
    () => turn,
  )
}

export type TurnRequest = {
  conversationId?: string
  content?: string
  attachments?: Attachment[]
  regenerate?: boolean
  model: string
  /** Fires once when a new conversation has been created for this turn. */
  onConversation?: (conversation: Conversation) => void
}

/**
 * Sends one message (or answers the last question again) and streams the
 * reply into the turn. It never throws: a refusal or stream error is shown on
 * the turn, and the question stays saved so it can be tried again.
 */
export async function startTurn(request: TurnRequest): Promise<void> {
  if (turn) turn.stop()

  let conversation = request.conversationId ? findConversation(request.conversationId) : undefined
  if (!conversation && !request.regenerate) {
    conversation = createConversation(request.model)
    request.onConversation?.(conversation)
  }
  if (!conversation) return

  if (request.regenerate) {
    if (!conversation.messages.some((m) => m.role === 'user')) return
    dropLastReply(conversation.id)
  } else {
    addMessage(conversation.id, newMessage('user', (request.content ?? '').trim(), null, request.attachments ?? []))
  }
  const conversationId = conversation.id
  const history = (findConversation(conversationId)?.messages ?? []).slice(-MAX_CONTEXT_MESSAGES)
  const model = request.model || conversation.model

  const controller = new AbortController()
  let latest: Turn = { conversationId, text: '', status: 'waiting', error: null, stop: () => controller.abort() }
  set(latest)

  try {
    const text = await streamReply({
      model,
      messages: history,
      signal: controller.signal,
      onReasoning: () => {
        if (turn !== latest || latest.status !== 'waiting') return
        latest = { ...latest, status: 'thinking' }
        set(latest)
      },
      onDelta: (delta) => {
        if (turn !== latest) return
        latest = { ...latest, text: latest.text + delta, status: 'streaming' }
        set(latest)
      },
    })
    // A newer turn (or a reset) replaced this one while it was running.
    if (turn !== latest) return
    if (!text.trim()) {
      if (controller.signal.aborted) {
        set(null)
        return
      }
      set({ ...latest, status: 'error', error: 'The model sent an empty reply. Try again.' })
      return
    }
    addMessage(conversationId, { ...newMessage('assistant', text, model), interrupted: controller.signal.aborted })
    set(null)
  } catch (error) {
    if (turn !== latest) return
    if (controller.signal.aborted) {
      // Stopped by the user: keep the partial reply, marked as stopped.
      if (latest.text.trim()) addMessage(conversationId, { ...newMessage('assistant', latest.text, model), interrupted: true })
      set(null)
      return
    }
    const message = error instanceof AiError ? error.message : 'Could not reach the AI service. Check your connection and try again.'
    set({ ...latest, status: 'error', error: message })
  }
}
