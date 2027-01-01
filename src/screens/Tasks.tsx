import { useState } from 'react'
import { Button, Card, Empty, Field, Icon, Tag, inputCls, ACCENT, cn, ErrorNote } from '../ui'
import { Task, today } from '../data'
import { createTask, updateTask } from '../api'

export default function Tasks({ tasks, setTasks }: { tasks: Task[]; setTasks: (f: (t: Task[]) => Task[]) => void }) {
  const [tab, setTab] = useState<'Pending' | 'Completed'>('Pending')
  const [view, setView] = useState<'list' | 'cal'>('list')
  const [title, setTitle] = useState(''); const [due, setDue] = useState(today)
  const [pri, setPri] = useState<Task['priority']>('Medium')
  const [err, setErr] = useState(''); const [adding, setAdding] = useState(false)
  const [savingId, setSavingId] = useState<string | number | null>(null)
  const [selected, setSelected] = useState<Task | null>(null)
  const [notice, setNotice] = useState('')
  const list = tasks.filter((task) => tab === 'Pending' ? !task.done : task.done)
  const toggle = async (task: Task) => {
    setSavingId(task.id); setErr('')
    try {
      await updateTask(String(task.id), { status: task.done ? 'open' : 'completed' })
      setTasks((current) => current.map((item) => item.id === task.id ? { ...item, done: !item.done } : item))
    } catch (error) { setErr(error instanceof Error ? error.message : 'Could not update task.') }
    finally { setSavingId(null) }
  }
  const add = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return setErr('Please enter a task title.')
    setErr(''); setNotice(''); setAdding(true)
    try {
      const created = await createTask({ title: title.trim(), due_at: due || null, priority: pri.toLowerCase() as 'low' | 'medium' | 'high' })
      setTasks((current) => [{
        id: created.id, title: created.title, due: created.due_at?.slice(0, 10) || '',
        priority: (created.priority.charAt(0).toUpperCase() + created.priority.slice(1)) as Task['priority'],
        reminder: 'None', done: false,
      }, ...current])
      setTitle(''); setNotice('Task saved to the local database.')
    } catch (error) { setErr(error instanceof Error ? error.message : 'Could not save task.') }
    finally { setAdding(false) }
  }
  const pTone = { High: 'red', Medium: 'amber', Low: 'green' } as const
  const now = new Date(); const y = now.getFullYear(), m = now.getMonth()
  const first = new Date(y, m, 1).getDay(); const days = new Date(y, m + 1, 0).getDate()
  return (
    <div className="max-w-[1180px] mx-auto space-y-5 relative">
      <div><h1 className="text-3xl font-extrabold text-white">Task Manager</h1><p className="text-white mt-1">Tasks are saved in the local database and synchronized with the dashboard.</p></div>
      <Card accent={ACCENT.tasks} className="p-5">
        <form onSubmit={add} className="grid grid-cols-[1fr_170px_140px_auto] gap-3 items-end">
          <Field label="New task"><input className={cn(inputCls, err && '!border-[#B3123A]')} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Review department report" /></Field>
          <Field label="Deadline"><input type="date" className={inputCls} value={due} onChange={(e) => setDue(e.target.value)} /></Field>
          <Field label="Priority"><select className={inputCls} value={pri} onChange={(e) => setPri(e.target.value as Task['priority'])}><option>High</option><option>Medium</option><option>Low</option></select></Field>
          <Button type="submit" icon="plus" loading={adding} className="h-11">Add task</Button>
        </form>
        {err && <div className="mt-3"><ErrorNote>{err}</ErrorNote></div>}
        {notice && <p role="status" className="text-sm text-[#075D43] mt-3">{notice}</p>}
      </Card>
      <div className="flex items-center justify-between">
        <div role="tablist" className="glass rounded-xl p-1 flex text-white">
          {(['Pending', 'Completed'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('px-5 h-9 rounded-lg text-sm font-semibold transition', tab === t ? 'bg-white text-[#2a1060]' : 'hover:bg-white/15')}>{t} ({tasks.filter((x) => (t === 'Pending') !== x.done).length})</button>)}
        </div>
        <div className="glass rounded-xl p-1 flex text-white">
          {([['list', 'list', 'List'], ['cal', 'cal', 'Calendar']] as const).map(([v, i, label]) => <button key={v} onClick={() => setView(v)} aria-pressed={view === v} className={cn('px-4 h-9 rounded-lg text-sm font-semibold flex items-center gap-2 transition', view === v ? 'bg-white text-[#2a1060]' : 'hover:bg-white/15')}><Icon n={i} s={16} />{label}</button>)}
        </div>
      </div>
      {view === 'list' ? <Card className="p-2">
        {list.length === 0 && <Empty icon="check" title={tab === 'Pending' ? 'No pending tasks' : 'No completed tasks'} hint="Add a task above or review a task suggestion from an email." />}
        {list.sort((a, b) => a.due.localeCompare(b.due)).map((task) => (
          <div key={task.id} className="flex items-center gap-4 p-3.5 rounded-xl hover:bg-[#F6F3FD]">
            <input type="checkbox" checked={task.done} disabled={savingId === task.id} onChange={() => void toggle(task)} aria-label={task.done ? 'Reopen task' : 'Complete task'} className="w-5 h-5 accent-[#E6006F]" />
            <button className="flex-1 text-left min-w-0" onClick={() => setSelected(task)}><span className={cn('block font-semibold truncate', task.done && 'line-through text-[#6f6a93]')}>{task.title}</span><span className="text-xs text-[#5b5680] mt-0.5 block">Created task · no reminder configured</span></button>
            {!task.done && task.due && task.due < today && <Tag tone="red">Overdue</Tag>}
            <Tag tone={pTone[task.priority]}>{task.priority}</Tag>
            <span className="text-sm font-medium w-20 text-right">{task.due ? new Date(task.due + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'No date'}</span>
          </div>
        ))}
      </Card> : <Card className="p-5">
        <h2 className="font-bold text-lg mb-3">{now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h2>
        <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-[#5b5680] mb-1.5">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div key={day}>{day}</div>)}</div>
        <div className="grid grid-cols-7 gap-1.5">{[...Array(first)].map((_, i) => <div key={'e' + i} />)}
          {[...Array(days)].map((_, i) => {
            const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`
            const dayTasks = tasks.filter((task) => task.due === ds && (tab === 'Pending' ? !task.done : task.done))
            return <div key={i} className={cn('min-h-[74px] rounded-xl p-1.5 border text-left', ds === today ? 'border-[#E6006F] bg-[#FFF0F7]' : 'border-[#ECE8F7] bg-white')}><span className="text-xs font-bold">{i + 1}</span>
              {dayTasks.slice(0, 2).map((task) => <button key={task.id} onClick={() => setSelected(task)} className="mt-1 block w-full truncate rounded px-1 text-[10px] font-semibold bg-[#FFB800] text-[#1E1B3A] text-left">{task.title}</button>)}
              {dayTasks.length > 2 && <span className="text-[10px] text-[#5b5680]">+{dayTasks.length - 2} more</span>}</div>
          })}
        </div>
      </Card>}
      {selected && <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4" role="presentation" onClick={() => setSelected(null)}><div className="card max-w-lg w-full p-5" role="dialog" aria-modal="true" aria-label="Task details" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-start gap-3"><h2 className="font-bold text-lg">{selected.title}</h2><button onClick={() => setSelected(null)} aria-label="Close"><Icon n="x" /></button></div>
        <p className="text-sm text-[#5b5680] mt-2">Due: {selected.due || 'No deadline set'}</p><p className="text-sm text-[#5b5680] mt-1">Priority: {selected.priority}</p>
        <div className="flex justify-end mt-4"><Button onClick={() => { void toggle(selected); setSelected(null) }}>{selected.done ? 'Reopen task' : 'Mark complete'}</Button></div>
      </div></div>}
    </div>
  )
}
