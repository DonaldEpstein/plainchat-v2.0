// The product's configuration. Most customisation happens here: the name, the
// assistant's instructions, which models people may pick, and the limits.

export const BRAND = 'PlainChat'
export const TAGLINE = 'Free chat, no account.'

/** What the assistant is told before every conversation. */
export const SYSTEM_PROMPT = `You are ${BRAND}, a thoughtful assistant. Be clear and direct. Match the length of your answer to the question: short for simple ones, structured for complex ones. Use Markdown when it helps (lists, headings, code blocks with a language), never for decoration. If you are unsure, say so.`

/**
 * The public gateway the browser calls directly. No key is sent: the free
 * models (`:free` / `-free` ids) are limited per visitor IP address.
 */
export const API_URL = 'https://ai-gateway.kilo.ai/api/v1'

/**
 * Models people may choose, in picker order. All are free models on the
 * gateway. GET {API_URL}/models lists the current catalogue.
 */
export const MODELS = [
  { id: 'upstage/solar-mini-4-5-free', name: 'Solar Mini 4.5', description: 'Quick answers for everyday questions' },
  { id: 'particle-ai/particle-1:free', name: 'Particle 1', description: 'Reads pictures. Use it for images', vision: true },
  { id: 'nvidia/nemotron-3.5-lightning:free', name: 'Nemotron 3.5 Lightning', description: 'Stronger reasoning, a little slower' },
  { id: 'recursive/flint-v1.1:free', name: 'Flint 1.1', description: 'Balanced chat' },
  { id: 'reflection/beam-contributor', name: 'Beam 1.0 Contributor', description: 'Very long documents and chats' },
] as const
export type ModelId = (typeof MODELS)[number]['id']
export const DEFAULT_MODEL: ModelId = 'upstage/solar-mini-4-5-free'
/** The model chosen for a new message that has a picture. */
export const VISION_MODEL: ModelId = 'particle-ai/particle-1:free'

/** True when the model can read pictures sent with a message. */
export function readsImages(modelId: string): boolean {
  const model = MODELS.find((m) => m.id === modelId)
  return Boolean(model && 'vision' in model && model.vision)
}

/** How much history goes to the model with each message. */
export const MAX_CONTEXT_MESSAGES = 20
export const MAX_MESSAGE_CHARS = 8_000
export const MAX_OUTPUT_TOKENS = 4_096

/** Attachments: pictures and text files added to one message. */
export const MAX_ATTACHMENTS = 4
/** Pictures are made smaller than this before they are stored or sent. */
export const MAX_IMAGE_SIDE = 1024
/** A text file sends only this many characters. */
export const MAX_TEXT_FILE_CHARS = 20_000

/** Shown on an empty chat. */
export const SUGGESTIONS = [
  'Explain how compound interest works with a quick example',
  'Draft a polite follow-up email about a late invoice',
  'Give me a 20-minute bodyweight workout for a small room',
  'What should I know before adopting a cat?',
]
