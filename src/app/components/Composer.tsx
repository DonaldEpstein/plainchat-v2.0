import { ArrowUp, FileText, Plus, Square, X } from 'lucide-react'
import { useEffect, useRef, type KeyboardEvent } from 'react'

import { MAX_ATTACHMENTS, MAX_MESSAGE_CHARS } from '../../shared/config'
import type { Attachment } from '../../shared/types'
import { cx } from '../lib/cx'

const ACCEPT = [
  'image/*',
  '.txt', '.text', '.md', '.markdown', '.csv', '.tsv', '.json', '.jsonl', '.xml',
  '.yaml', '.yml', '.html', '.htm', '.css', '.js', '.jsx', '.ts', '.tsx', '.py',
  '.java', '.c', '.h', '.cpp', '.hpp', '.cs', '.go', '.rs', '.rb', '.php', '.swift',
  '.kt', '.sh', '.bash', '.sql', '.log', '.ini', '.toml', '.cfg', '.conf', '.env',
].join(',')

/** The remove button on an attachment chip. */
function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-fg text-white shadow-card transition-transform hover:scale-105"
    >
      <X className="size-3" />
    </button>
  )
}

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  busy,
  disabled,
  placeholder,
  autoFocus,
  attachments = [],
  onAddFiles,
  onRemoveAttachment,
  blocked,
  notice,
}: {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  onStop: () => void
  /** A reply is being generated. */
  busy: boolean
  disabled?: boolean
  placeholder?: string
  autoFocus?: boolean
  /** Pictures and text files waiting to be sent with the message. */
  attachments?: Attachment[]
  onAddFiles?: (files: File[]) => void
  onRemoveAttachment?: (id: string) => void
  /** True when the message holds a picture that the model cannot read. */
  blocked?: boolean
  /** A short line under the field: why sending is blocked, or a file error. */
  notice?: string | null
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = '0px'
    const full = el.scrollHeight
    el.style.height = `${Math.min(full, 220)}px`
    el.style.overflowY = full > 220 ? 'auto' : 'hidden'
  }, [value])
  useEffect(() => {
    if (autoFocus && !disabled) ref.current?.focus()
  }, [autoFocus, disabled])
  const hasText = value.trim().length > 0
  const canSend = !disabled && !busy && !blocked && (hasText || attachments.length > 0) && value.length <= MAX_MESSAGE_CHARS
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      if (canSend) onSend()
    }
  }
  const over = value.length > MAX_MESSAGE_CHARS
  const canAdd = !disabled && !busy && attachments.length < MAX_ATTACHMENTS && Boolean(onAddFiles)
  const shownNotice = notice ?? (over ? `${value.length.toLocaleString()} / ${MAX_MESSAGE_CHARS.toLocaleString()}` : null)
  return (
    <div className={cx('round rounded-[32px] bg-surface shadow-composer transition-[box-shadow] focus-within:shadow-[0_1px_2px_rgb(30_44_52/0.07),0_8px_32px_-12px_rgb(30_44_52/0.26),0_0_0_1px_rgb(30_44_52/0.18)]', disabled && 'opacity-70')}>
      {attachments.length > 0 && (
        <ul className="flex flex-wrap gap-2.5 px-4 pb-1 pt-3.5" aria-label="Attachments">
          {attachments.map((a) =>
            a.kind === 'image' ? (
              <li key={a.id} className="relative">
                <img src={a.data} alt={a.name} className="size-16 rounded-[12px] border border-line object-cover" />
                <RemoveButton label={`Remove ${a.name}`} onClick={() => onRemoveAttachment?.(a.id)} />
              </li>
            ) : (
              <li key={a.id} className="relative">
                <span className="inline-flex h-10 max-w-[220px] items-center gap-1.5 rounded-[12px] border border-line bg-surface-2 pl-2.5 pr-3 text-[12.5px] text-fg">
                  <FileText className="size-3.5 shrink-0 text-muted" />
                  <span className="truncate">{a.name}</span>
                </span>
                <RemoveButton label={`Remove ${a.name}`} onClick={() => onRemoveAttachment?.(a.id)} />
              </li>
            ),
          )}
        </ul>
      )}
      <div className="flex items-center gap-1.5 px-2 py-1.5">
        <input
          ref={fileRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          aria-label="Add pictures or files"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? [])
            e.target.value = ''
            if (files.length > 0) onAddFiles?.(files)
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={!canAdd}
          aria-label="Add pictures or files"
          title="Add pictures or text files"
          className="round grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-40"
        >
          <Plus className="size-5" />
        </button>
        <textarea
          ref={ref}
          rows={1}
          value={value}
          disabled={disabled}
          placeholder={placeholder ?? 'Message'}
          aria-label="Message"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 resize-none overflow-hidden bg-transparent px-0.5 py-2 text-[15px] leading-[1.5] text-fg placeholder:text-faint focus:outline-none"
        />
        {busy ? (
          <button type="button" onClick={onStop} aria-label="Stop" className="round grid size-9 shrink-0 place-items-center rounded-full bg-accent text-white transition-transform active:scale-95">
            <Square className="size-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSend}
            disabled={!canSend}
            aria-label="Send"
            className="round grid size-9 shrink-0 place-items-center rounded-full bg-accent text-white transition-[opacity,transform] hover:bg-[#4d6c7c] active:scale-95 disabled:opacity-30"
          >
            <ArrowUp className="size-[18px]" />
          </button>
        )}
      </div>
      {shownNotice && (
        <p className="px-5 pb-3 text-[12px] leading-snug text-danger" aria-live="polite">
          {shownNotice}
        </p>
      )}
    </div>
  )
}
