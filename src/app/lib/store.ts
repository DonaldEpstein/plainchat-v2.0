// The chats, kept in this browser's localStorage. No server and no account:
// every visitor has their own list, synced across tabs of the same browser.

import { useSyncExternalStore } from 'react'

import { DEFAULT_MODEL, MODELS } from '../../shared/config'
import type { Attachment, Conversation, Message } from '../../shared/types'

const KEY = 'plainchat.chats.v1'

type State = { conversations: Conversation[]; model: string }

const empty = (): State => ({ conversations: [], model: DEFAULT_MODEL })

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return empty()
    const parsed = JSON.parse(raw) as Partial<State>
    const conversations = Array.isArray(parsed.conversations)
      ? parsed.conversations.filter(
          (c): c is Conversation => Boolean(c) && typeof c.id === 'string' && typeof c.title === 'string' && Array.isArray(c.messages),
        )
      : []
    const model = typeof parsed.model === 'string' && MODELS.some((m) => m.id === parsed.model) ? parsed.model : DEFAULT_MODEL
    return { conversations, model }
  } catch {
    return empty()
  }
}

let state: State = load()
const listeners = new Set<() => void>()

function commit(next: State) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage is full or blocked: the chat still works in memory */
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useStore(): State {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

export function getState(): State {
  return state
}

// Another tab changed the chats: follow it.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== KEY) return
    state = load()
    listeners.forEach((listener) => listener())
  })
}

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`)

export function titleFrom(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim()
  if (!line) return 'New chat'
  return line.length > 48 ? `${line.slice(0, 48).trimEnd()}…` : line
}

export function findConversation(id: string | undefined): Conversation | undefined {
  return id ? state.conversations.find((c) => c.id === id) : undefined
}

export function createConversation(model: string): Conversation {
  const now = Date.now()
  const conversation: Conversation = { id: newId(), title: 'New chat', model, createdAt: now, updatedAt: now, messages: [] }
  commit({ ...state, conversations: [conversation, ...state.conversations] })
  return conversation
}

export function newMessage(role: Message['role'], content: string, model: string | null = null, attachments: Attachment[] = []): Message {
  return { id: newId(), role, content, model, interrupted: false, createdAt: Date.now(), ...(attachments.length ? { attachments } : {}) }
}

function patchConversation(id: string, patch: (c: Conversation) => Conversation) {
  commit({ ...state, conversations: state.conversations.map((c) => (c.id === id ? patch(c) : c)) })
}

export function addMessage(id: string, message: Message) {
  patchConversation(id, (c) => ({
    ...c,
    title:
      c.title === 'New chat' && message.role === 'user'
        ? titleFrom(message.content || message.attachments?.map((a) => a.name).join(', ') || '')
        : c.title,
    updatedAt: message.createdAt,
    messages: [...c.messages, message],
  }))
}

/** Drops the messages after the last question, so a reply can be generated again. */
export function dropLastReply(id: string) {
  patchConversation(id, (c) => {
    let end = c.messages.length
    while (end > 0 && c.messages[end - 1].role === 'assistant') end--
    return { ...c, messages: c.messages.slice(0, end) }
  })
}

export function setConversationModel(id: string, model: string) {
  patchConversation(id, (c) => ({ ...c, model }))
}

export function renameConversation(id: string, title: string) {
  patchConversation(id, (c) => ({ ...c, title }))
}

export function deleteConversation(id: string) {
  commit({ ...state, conversations: state.conversations.filter((c) => c.id !== id) })
}

export function setDefaultModel(model: string) {
  commit({ ...state, model })
}
