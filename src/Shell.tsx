import { ReactNode, useState } from 'react'
import { Icon, cn, Backdrop, Tag } from './ui'
import { Profile, initials } from './data'

export type Page = 'dashboard' | 'email' | 'docs' | 'tasks' | 'calendar' | 'chat' | 'settings' | 'profile'
const nav: { id: Page; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'home' },
  { id: 'email', label: 'Email', icon: 'mail' },
  { id: 'docs', label: 'Documents', icon: 'doc' },
  { id: 'tasks', label: 'Tasks', icon: 'check' },
  { id: 'calendar', label: 'Calendar', icon: 'cal' },
  { id: 'chat', label: 'AI Chat', icon: 'chat' },
  { id: 'settings', label: 'Privacy & Settings', icon: 'shield' },
]
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="grid place-items-center rounded-xl bg-gradient-to-br from-[#FF8028] via-[#F64060] to-[#C7008C] text-white shadow-lg" style={{ width: size, height: size }}>
      <Icon n="spark" s={size * 0.55} />
    </span>
  )
}

export default function Shell({ page, go, children, profile }: { page: Page; go: (p: Page) => void; children: ReactNode; profile: Profile }) {
  const [open, setOpen] = useState(true)
  const [bell, setBell] = useState(false)
  const variant = page === 'dashboard' ? 'sunrise' : 'twilight'
  return (
    <Backdrop variant={variant}>
      <div className="flex h-full">
        <aside className={cn('glass border-r border-white/10 text-white flex flex-col py-5 px-3 transition-all duration-300 shrink-0', open ? 'w-64' : 'w-20')}>
          <div className={cn('flex items-center gap-3 px-2 mb-8', !open && 'justify-center px-0')}>
            <Logo />
            {open && <div><p className="font-head font-extrabold text-lg leading-none" style={{ fontFamily: 'var(--font-head)' }}>Sarvy</p><p className="text-[11px] text-white/80 mt-1">Faculty AI Assistant</p></div>}
          </div>
          <nav className="flex flex-col gap-1.5 flex-1" aria-label="Main">
            {nav.map((n) => (
              <button key={n.id} onClick={() => go(n.id)} title={n.label} aria-current={page === n.id ? 'page' : undefined}
                className={cn('flex items-center gap-3 h-11 rounded-xl px-3 text-sm font-semibold transition', !open && 'justify-center px-0', page === n.id ? 'bg-white text-[#2a1060] shadow-lg' : 'text-white hover:bg-white/15 active:bg-white/25')}>
                <Icon n={n.icon} />{open && n.label}
              </button>
            ))}
          </nav>
          <button onClick={() => setOpen(!open)} className="flex items-center gap-3 h-10 rounded-xl px-3 text-sm text-white/90 hover:bg-white/15 mb-3" aria-label="Collapse sidebar">
            <Icon n={open ? 'chevL' : 'chevR'} />{open && 'Collapse'}
          </button>
          <button onClick={() => go('profile')} title="My profile" className={cn('flex items-center gap-3 rounded-xl p-2 text-left transition hover:bg-white/20', page === 'profile' ? 'bg-white/25 ring-1 ring-white/50' : 'bg-white/10', !open && 'justify-center')}>
            <span className="grid place-items-center w-10 h-10 rounded-full bg-[#FFB800] text-[#1E1B3A] font-bold shrink-0">{initials(profile.name)}</span>
            {open && <span className="min-w-0"><span className="block text-sm font-semibold truncate">{profile.name}</span><span className="block text-xs text-white/80 truncate">{profile.designation}</span></span>}
          </button>
        </aside>
        <div className="flex-1 flex flex-col min-w-0">
          <header className="glass border-b border-white/10 h-16 flex items-center gap-4 px-6 text-white shrink-0 relative z-20">
            <div className="relative flex-1 max-w-md">
              <Icon n="search" s={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/80" />
              <input aria-label="Global search" placeholder="Search emails, documents, tasks..." className="w-full h-10 rounded-[10px] bg-white/15 hover:bg-white/20 focus:bg-white/25 border border-white/20 pl-10 pr-3 text-sm text-white placeholder:text-white/75 outline-none" />
            </div>
            <div className="flex-1" />
            <span className="hidden lg:inline-flex items-center gap-2 rounded-full bg-[#0FB5A6]/25 border border-[#5eead4]/50 px-3 h-8 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#5eead4]" />Local mode: data stays on this device
            </span>
            <div className="relative">
              <button onClick={() => setBell(!bell)} aria-label="Notifications" className="relative grid place-items-center w-10 h-10 rounded-[10px] bg-white/15 hover:bg-white/25 border border-white/20">
                <Icon n="bell" /><span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#FF0060] ring-2 ring-[#2a1060]" />
              </button>
              {bell && (
                <div className="card absolute right-0 top-12 w-80 p-2 pop text-[#1E1B3A]">
                  {[['Marks submission closes today', 'Tasks', 'tasks'], ['2 new important emails', 'Email', 'email'], ['NAAC file shared with you', 'Documents', 'docs']].map(([t, m, p]) => (
                    <button key={t} onClick={() => { setBell(false); go(p as Page) }} className="w-full flex items-center justify-between gap-3 text-left p-3 rounded-lg hover:bg-[#F3EFFC] text-sm"><span className="font-medium">{t}</span><Tag tone="violet">{m}</Tag></button>
                  ))}
                </div>
              )}
            </div>
          </header>
          <main className="flex-1 overflow-y-auto scroll-thin p-7">{children}</main>
        </div>
      </div>
    </Backdrop>
  )
}
