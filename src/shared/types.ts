// Types for the chat data stored in the browser.

export type Role = 'user' | 'assistant'

/** A picture or a text file added to a user message. */
export interface Attachment {
  id: string
  kind: 'image' | 'text'
  /** File name, shown to the user and to the model. */
  name: string
  /** Image: a data URL. Text file: its text. */
  data: string
  /** Text file: true when only the start of a long file is kept. */
  truncated?: boolean
}

export interface Message {
  id: string
  role: Role
  content: string
  attachments?: Attachment[]
  model: string | null
  /** True when generation stopped before the model finished. */
  interrupted: boolean
  createdAt: number
}

export interface Conversation {
  id: string
  title: string
  model: string
  createdAt: number
  updatedAt: number
  messages: Message[]
}
