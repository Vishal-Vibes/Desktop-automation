import { useEffect, useState } from 'react'
import { Card, IconTile, Tag, Icon, ACCENT, Empty } from '../ui'
import { Task, today, docs, greetName } from '../data'
import { listEmails, type ApiEmail } from '../api'
import type { Page } from '../Shell'

function greeting() {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}
export default function Dashboard({ name, tasks, toggle, go, ask }: { name: string; tasks: Task[]; toggle: (id: number | string) => void; go: (p: Page) => void; ask: (q: string) => void }) {
  const [q, setQ] = useState('')
  const [mail, setMail] = useState<ApiEmail[]>([])
  useEffect(() => { void listEmails().then(setMail).catch(() => setMail([])) }, [])
  const todays = tasks.filter((task) => task.due === today)
  const pending = tasks.filter((task) => !task.done && task.due !== today)
  const date = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const tiles = [
    { label: 'Email Assistant', detail: `${mail.length} messages`, icon: 'mail', color: ACCENT.email, page: 'email' },
    { label: 'Documents', detail: 'Not enabled yet', icon: 'doc', color: ACCENT.docs, page: 'docs' },
    { label: 'Task Manager', detail: `${tasks.filter((task) => !task.done).length} open`, icon: 'check', color: ACCENT.tasks, page: 'tasks' },
    { label: 'AI Chat', detail: 'Ask the assistant', icon: 'chat', color: ACCENT.chat, page: 'chat' },
  ] as const
  return (
    <div className="max-w-[1180px] mx-auto space-y-6">
      <section className="glass rounded-2xl p-7 text-white border border-white/15 flex items-center justify-between">
        <div><p className="text-sm font-semibold text-white">{date}</p><h1 className="text-4xl font-extrabold mt-1">{greeting()}, {greetName(name)}</h1>
          <p className="mt-2 text-white/95">You have {todays.filter((task) => !task.done).length} tasks due today and {mail.length} messages in your local inbox.</p></div>
        <div className="grid place-items-center w-20 h-20 rounded-full bg-gradient-to-br from-[#FFB800] to-[#FF8028] text-[#1E1B3A] shadow-xl"><Icon n="spark" s={36} /></div>
      </section>
      <div className="grid grid-cols-4 gap-4">{tiles.map((tile) => (
        <button key={tile.label} onClick={() => go(tile.page)} className="card text-left p-4 flex items-center gap-3 hover:-translate-y-1 hover:shadow-2xl active:translate-y-0 transition" style={{ borderTop: `4px solid ${tile.color}` }}>
          <IconTile n={tile.icon} color={tile.color} s={46} /><span><span className="block font-bold" style={{ fontFamily: 'var(--font-head)' }}>{tile.label}</span><span className="text-sm text-[#4d4875]">{tile.detail}</span></span>
        </button>
      ))}</div>
      <div className="grid grid-cols-2 gap-5">
        <Card accent={ACCENT.tasks} className="p-5"><h2 className="font-bold text-lg mb-3">Today's tasks</h2>
          {todays.length ? todays.map((task) => <label key={task.id} className="flex items-center gap-3 py-2.5 border-b border-[#ECE8F7] last:border-0 cursor-pointer">
            <input type="checkbox" checked={task.done} onChange={() => toggle(task.id)} className="w-5 h-5 accent-[#E6006F]" />
            <span className={task.done ? 'line-through text-[#6f6a93]' : 'font-medium'}>{task.title}</span>
            {task.priority === 'High' && !task.done && <span className="ml-auto"><Tag tone="red">High</Tag></span>}
          </label>) : <Empty icon="check" title="Nothing due today" hint="Tasks you add or approve from an email will appear here." />}
        </Card>
        <Card accent={ACCENT.tasks} className="p-5"><div className="flex justify-between items-center mb-3"><h2 className="font-bold text-lg">Pending tasks</h2><button onClick={() => go('tasks')} className="text-sm font-semibold text-[#B0004F] hover:underline">View all</button></div>
          {pending.length === 0 ? <Empty icon="check" title="No other pending tasks" /> : pending.slice(0, 4).map((task) => {
            const overdue = Boolean(task.due) && task.due < today
            return <div key={task.id} className="flex items-center gap-3 py-2.5 border-b border-[#ECE8F7] last:border-0"><span className="font-medium flex-1">{task.title}</span>{overdue ? <Tag tone="red">Overdue</Tag> : <Tag>{task.due ? new Date(task.due + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'No date'}</Tag>}</div>
          })}
        </Card>
        <Card accent={ACCENT.email} className="p-5"><div className="flex justify-between items-center mb-3"><h2 className="font-bold text-lg">Recent emails</h2><button onClick={() => go('email')} className="text-sm font-semibold text-[#B0004F] hover:underline">Open inbox</button></div>
          {mail.length === 0 ? <Empty icon="mail" title="Inbox is empty" hint="Connect Gmail from the Email Assistant." /> : mail.slice(0, 3).map((item) => <button key={item.id} onClick={() => go('email')} className="w-full text-left py-2.5 px-2 -mx-2 rounded-lg hover:bg-[#F6F3FD] flex gap-3 items-start">
            <span className="mt-1.5 w-2 h-2 rounded-full shrink-0 bg-[#FF6B6B]" /><span className="min-w-0"><span className="block font-semibold text-sm truncate">{item.sender}</span><span className="block text-sm text-[#3d3866] truncate">{item.subject}</span></span>
          </button>)}
        </Card>
        <Card accent={ACCENT.docs} className="p-5"><div className="flex justify-between items-center mb-3"><h2 className="font-bold text-lg">Documents</h2><button onClick={() => go('docs')} className="text-sm font-semibold text-[#B0004F] hover:underline">View status</button></div>
          {docs.length === 0 ? <Empty icon="doc" title="Document processing is planned next" hint="Uploads and AI document answers are not active in this release." /> : docs.slice(0, 3).map((doc) => <div key={doc.id} className="py-2"><p className="font-semibold text-sm truncate">{doc.name}</p></div>)}
        </Card>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); if (q.trim()) ask(q) }} className="card p-2.5 flex items-center gap-3" style={{ borderTop: `4px solid ${ACCENT.chat}` }}>
        <IconTile n="spark" color={ACCENT.chat} s={40} /><input value={q} onChange={(event) => setQ(event.target.value)} aria-label="Ask assistant" placeholder="Ask the faculty assistant…" className="flex-1 h-11 bg-transparent outline-none placeholder:text-[#6f6a93]" />
        <button className="h-11 px-5 rounded-[10px] bg-[#E6006F] hover:bg-[#C70061] active:bg-[#A8004F] text-white font-semibold flex items-center gap-2 transition">Ask Sarvy <Icon n="send" s={16} /></button>
      </form>
    </div>
  )
}
