import { AnimatePresence, motion } from 'motion/react'
import { Menu as MenuIcon, MoreHorizontal, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router'

import { BRAND } from '../../shared/config'
import type { Conversation } from '../../shared/types'
import { cx } from '../lib/cx'
import { DAY_GROUPS, dayGroup } from '../lib/format'
import { deleteConversation, renameConversation, useStore } from '../lib/store'
import { useTurn } from '../lib/chat'
import { Button, ConfirmDialog, Dialog, Input, Menu } from './ui'

export function Logo({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <Link to="/" className={cx('inline-flex items-center gap-2.5 text-[15px] font-semibold tracking-tight', className)}>
      <Mark size={size} />
      {BRAND}
    </Link>
  )
}

/** The brand mark: a plain speech bubble. */
export function Mark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <span className={cx('grid shrink-0 place-items-center rounded-[9px] bg-accent text-white', className)} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 64 64" width={size * 0.64} height={size * 0.64} fill="currentColor">
        <path d="M16 13h32a9 9 0 0 1 9 9v14a9 9 0 0 1-9 9H34L20 57V45h-4a9 9 0 0 1-9-9V22a9 9 0 0 1 9-9z" />
      </svg>
    </span>
  )
}

export function Shell() {
  const [drawer, setDrawer] = useState(false)
  const location = useLocation()
  useEffect(() => setDrawer(false), [location.pathname])
  return (
    <div className="flex h-dvh overflow-hidden">
      <aside className="hidden w-[264px] shrink-0 flex-col border-r border-line bg-surface md:flex">
        <Sidebar />
      </aside>
      <AnimatePresence>
        {drawer && (
          <motion.div key="drawer" className="fixed inset-0 z-40 bg-fg/30 md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onMouseDown={() => setDrawer(false)}>
            <motion.aside
              className="absolute inset-y-0 left-0 flex w-[284px] flex-col bg-surface shadow-dialog"
              initial={{ x: -40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -40, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <Sidebar onClose={() => setDrawer(false)} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 px-3 md:hidden">
          <Button variant="ghost" size="icon" aria-label="Open menu" onClick={() => setDrawer(true)}>
            <MenuIcon />
          </Button>
          <Logo size={24} />
        </header>
        <Outlet />
      </div>
    </div>
  )
}

function Sidebar({ onClose }: { onClose?: () => void }) {
  const { conversations } = useStore()
  const turn = useTurn()
  const groups = DAY_GROUPS.map((group) => ({ group, items: conversations.filter((c) => dayGroup(c.updatedAt) === group) })).filter((g) => g.items.length)
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex h-14 items-center justify-between px-4">
        <Logo />
        {onClose && (
          <button type="button" aria-label="Close menu" onClick={onClose} className="grid size-8 place-items-center rounded-tile text-muted transition-colors hover:bg-surface-2 hover:text-fg">
            <X className="size-4" />
          </button>
        )}
      </div>
      <div className="px-3">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            cx('flex h-9 items-center gap-2 rounded-control px-3 text-[13.5px] font-medium transition-colors', isActive && !turn ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg')
          }
        >
          <Plus className="size-4" />
          New chat
        </NavLink>
      </div>
      <nav className="scrollbar-thin mt-3 flex-1 overflow-y-auto px-3 pb-3" aria-label="Chats">
        {groups.map(({ group, items }) => (
          <section key={group} className="mb-4">
            <h2 className="px-3 pb-1.5 pt-1 text-[11.5px] font-medium text-faint">{group}</h2>
            <ul className="space-y-0.5">
              {items.map((conversation) => (
                <ConversationRow key={conversation.id} conversation={conversation} streaming={turn?.conversationId === conversation.id} />
              ))}
            </ul>
          </section>
        ))}
        {groups.length === 0 && <p className="px-3 pt-6 text-center text-[13px] text-faint">Your chats will appear here.</p>}
      </nav>
      <div className="border-t border-line px-4 py-3 text-[12px] leading-relaxed text-faint">
        No account needed. Chats stay in this browser.
      </div>
    </div>
  )
}

function ConversationRow({ conversation, streaming }: { conversation: Conversation; streaming: boolean }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const active = id === conversation.id
  const [renaming, setRenaming] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [title, setTitle] = useState(conversation.title)

  const saveTitle = () => {
    const next = title.trim()
    if (!next) return
    renameConversation(conversation.id, next)
    setRenaming(false)
  }
  return (
    <li className="group relative">
      <NavLink
        to={`/c/${conversation.id}`}
        className={cx('flex h-9 items-center gap-2 rounded-control pl-3 pr-9 text-[13.5px] transition-colors', active ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg')}
      >
        <span className="min-w-0 flex-1 truncate">{conversation.title}</span>
        {streaming && <span className="round size-1.5 shrink-0 animate-pulse rounded-full bg-accent" />}
      </NavLink>
      <span className={cx('absolute right-1 top-1/2 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100', active && 'opacity-100')}>
        <Menu
          trigger={
            <button type="button" aria-label={`Options for ${conversation.title}`} className="grid size-7 place-items-center rounded-tile text-faint transition-colors hover:bg-surface-2 hover:text-fg">
              <MoreHorizontal className="size-4" />
            </button>
          }
          items={[
            {
              label: 'Rename',
              icon: <Pencil />,
              onSelect: () => {
                setTitle(conversation.title)
                setRenaming(true)
              },
            },
            { label: 'Delete', icon: <Trash2 />, danger: true, onSelect: () => setConfirm(true) },
          ]}
        />
      </span>
      <Dialog
        open={renaming}
        onClose={() => setRenaming(false)}
        title="Rename chat"
        footer={
          <>
            <Button onClick={() => setRenaming(false)}>Cancel</Button>
            <Button variant="primary" disabled={!title.trim()} onClick={saveTitle}>
              Save
            </Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            saveTitle()
          }}
        >
          <Input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} aria-label="Title" />
        </form>
      </Dialog>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete this chat?"
        description="Its messages are removed from this browser for good."
        onConfirm={() => {
          deleteConversation(conversation.id)
          setConfirm(false)
          if (active) navigate('/', { replace: true })
        }}
      />
    </li>
  )
}
