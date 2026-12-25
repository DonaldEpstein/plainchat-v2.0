import { motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { BRAND, MAX_ATTACHMENTS, MODELS, SUGGESTIONS, VISION_MODEL, readsImages } from '../../shared/config'
import type { Attachment, Message } from '../../shared/types'
import { Composer } from '../components/Composer'
import { AssistantMessage, UserMessage } from '../components/Message'
import { ModelPicker } from '../components/ModelPicker'
import { AttachmentError, readAttachment } from '../lib/attachments'
import { startTurn, useTurn } from '../lib/chat'
import { findConversation, setConversationModel, setDefaultModel, useStore } from '../lib/store'

export function Chat() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { model: defaultModel } = useStore()
  const turn = useTurn()
  const [draft, setDraft] = useState('')
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [attachError, setAttachError] = useState<string | null>(null)

  const conversation = findConversation(id)
  const messages: Message[] = conversation?.messages ?? []
  const model = conversation?.model ?? defaultModel
  const mine = turn !== null && turn.conversationId === id && id !== undefined
  const busy = mine && turn.status !== 'error'

  useEffect(() => {
    setDraft('')
    setAttachments([])
    setAttachError(null)
  }, [id])

  const send = useCallback(
    (content: string, files: Attachment[]) => {
      content = content.trim()
      if (!content && files.length === 0) return
      setDraft('')
      setAttachments([])
      setAttachError(null)
      void startTurn({
        conversationId: id,
        content,
        attachments: files,
        model,
        onConversation: (created) => navigate(`/c/${created.id}`),
      })
    },
    [id, model, navigate],
  )

  const regenerate = useCallback(() => {
    if (!id) return
    void startTurn({ conversationId: id, regenerate: true, model })
  }, [id, model])

  const changeModel = (next: string) => {
    if (conversation) setConversationModel(conversation.id, next)
    else setDefaultModel(next)
  }

  const addFiles = async (files: File[]) => {
    setAttachError(null)
    const room = MAX_ATTACHMENTS - attachments.length
    if (room <= 0) {
      setAttachError(`You can add up to ${MAX_ATTACHMENTS} items in one message.`)
      return
    }
    const added: Attachment[] = []
    for (const file of files.slice(0, room)) {
      try {
        added.push(await readAttachment(file))
      } catch (error) {
        setAttachError(error instanceof AttachmentError ? error.message : `"${file.name}" could not be added.`)
      }
    }
    if (files.length > room) setAttachError(`You can add up to ${MAX_ATTACHMENTS} items in one message.`)
    if (added.length === 0) return
    setAttachments((prev) => [...prev, ...added].slice(0, MAX_ATTACHMENTS))
    // Pictures need a model that reads pictures: switch to one.
    if (added.some((a) => a.kind === 'image') && !readsImages(model)) changeModel(VISION_MODEL)
  }

  const removeAttachment = (attachmentId: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== attachmentId))
    setAttachError(null)
  }

  const hasImage = attachments.some((a) => a.kind === 'image')
  const modelName = MODELS.find((m) => m.id === model)?.name ?? model
  const blocked = hasImage && !readsImages(model)
  const notice = attachError ?? (blocked ? `${modelName} cannot read pictures. Pick a model that reads pictures.` : null)

  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant')
  const empty = !id && messages.length === 0 && !mine

  // Follow the reply as it streams, unless the reader has scrolled up.
  const scroller = useRef<HTMLDivElement>(null)
  const stick = useRef(true)
  const onScroll = () => {
    const el = scroller.current
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }
  useEffect(() => {
    const el = scroller.current
    if (el && stick.current) el.scrollTop = el.scrollHeight
  }, [messages.length, turn?.text, id])
  useEffect(() => {
    stick.current = true
  }, [id])

  if (id && !conversation && !mine) {
    return (
      <div className="grid flex-1 place-items-center p-6 text-center">
        <div>
          <p className="text-[15px] font-medium">This chat is not here any more.</p>
          <button type="button" onClick={() => navigate('/')} className="mt-2 text-[13.5px] text-muted underline underline-offset-2 hover:text-fg">
            Start a new one
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center px-3 md:h-14 md:px-5">
        <ModelPicker value={model} onChange={changeModel} disabled={busy} />
      </div>

      <div ref={scroller} onScroll={onScroll} className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[760px] px-4 pb-6 pt-2 md:px-6">
          {empty ? (
            <EmptyState onPick={(text) => send(text, [])} />
          ) : (
            <div className="space-y-7">
              {messages.map((message) =>
                message.role === 'user' ? (
                  <UserMessage key={message.id} content={message.content} attachments={message.attachments} />
                ) : (
                  <AssistantMessage
                    key={message.id}
                    content={message.content}
                    interrupted={message.interrupted}
                    onRegenerate={message.id === lastAssistant?.id && !turn ? regenerate : undefined}
                  />
                ),
              )}
              {mine && turn && (
                <AssistantMessage
                  key="pending"
                  content={turn.text}
                  streaming={turn.status !== 'error'}
                  error={turn.status === 'error' ? turn.error : null}
                  onRetry={() => {
                    regenerate()
                  }}
                />
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-[760px] px-4 pb-3 md:px-6 md:pb-5">
        <Composer
          value={draft}
          onChange={setDraft}
          onSend={() => send(draft, attachments)}
          onStop={() => turn?.stop()}
          busy={busy}
          placeholder={`Message ${BRAND}`}
          autoFocus
          attachments={attachments}
          onAddFiles={addFiles}
          onRemoveAttachment={removeAttachment}
          blocked={blocked}
          notice={notice}
        />
        <p className="mt-2 text-center text-[12px] leading-snug text-faint">
          Answered by free public models. They can be wrong, and providers may log prompts.
        </p>
      </div>
    </div>
  )
}

function EmptyState({ onPick }: { onPick: (text: string) => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="flex min-h-[52vh] flex-col items-center justify-end pb-8 text-center">
      <h1 className="text-balance text-[28px] font-semibold tracking-[-0.02em] md:text-[32px]">What can I help with?</h1>
      <p className="mt-2 text-[14px] text-muted">Free to use. No sign-up, no key.</p>
      <ul className="mt-7 grid w-full gap-2 sm:grid-cols-2">
        {SUGGESTIONS.map((text) => (
          <li key={text}>
            <button
              type="button"
              onClick={() => onPick(text)}
              className="h-full w-full rounded-card border border-line bg-surface px-4 py-3 text-left text-[13.5px] leading-snug text-muted shadow-[0_1px_2px_rgb(30_44_52/0.06)] transition-[border-color,color,background-color] hover:border-line-strong hover:text-fg"
            >
              {text}
            </button>
          </li>
        ))}
      </ul>
    </motion.div>
  )
}
