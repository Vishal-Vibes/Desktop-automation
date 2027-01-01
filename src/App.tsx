import { useEffect, useState } from 'react'
import Shell, { Page } from './Shell'
import Login from './screens/Login'
import Dashboard from './screens/Dashboard'
import Tasks from './screens/Tasks'
import Calendar from './screens/Calendar'
import Email from './screens/Email'
import Docs from './screens/Docs'
import Chat from './screens/Chat'
import Settings from './screens/Settings'
import Profile from './screens/Profile'
import { Task, initialProfile } from './data'
import { authLogout, listTasks, setApiToken, toUiTask, updateTask } from './api'

export default function App() {
  const [auth, setAuth] = useState(false)
  const [page, setPage] = useState<Page>('dashboard')
  const [tasks, setTasks] = useState<Task[]>([])
  const [profile, setProfile] = useState(initialProfile)
  const [seed, setSeed] = useState('')
  const [backendError, setBackendError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const handleUnauthorized = () => {
      setApiToken(null)
      setAuth(false)
      setTasks([])
    }
    window.addEventListener('assistant:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('assistant:unauthorized', handleUnauthorized)
  }, [])

  const signOut = () => {
    void authLogout().catch(() => undefined).finally(() => {
      setApiToken(null)
      setAuth(false)
      setTasks([])
    })
  }

  useEffect(() => {
    if (!auth) return
    let active = true
    setLoading(true)
    listTasks()
      .then((items) => { if (active) { setTasks(items.map(toUiTask)); setBackendError('') } })
      .catch((error) => { if (active) setBackendError(error instanceof Error ? error.message : 'Backend unavailable.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [auth])

  const toggle = async (id: number | string) => {
    const task = tasks.find((item) => item.id === id)
    if (!task) return
    try {
      await updateTask(String(id), { status: task.done ? 'open' : 'completed' })
      setTasks((current) => current.map((item) => item.id === id ? { ...item, done: !item.done } : item))
      setBackendError('')
    } catch (error) {
      setBackendError(error instanceof Error ? error.message : 'Could not update task.')
    }
  }

  if (!auth) return <Login onLogin={(token) => { setApiToken(token); setAuth(true); setPage('dashboard') }} />
  return (
    <Shell page={page} go={setPage} profile={profile}>
      {backendError && <div role="alert" className="mb-4 rounded-xl border border-[#F0B6B6] bg-[#FFF1F1] px-4 py-3 text-sm text-[#8A1F1F]">{backendError}</div>}
      {loading && <p className="mb-3 text-sm text-white/90">Loading your saved tasks…</p>}
      {page === 'dashboard' && <Dashboard name={profile.name} tasks={tasks} toggle={toggle} go={setPage} ask={(q) => { setSeed(q); setPage('chat') }} />}
      {page === 'email' && <Email />}
      {page === 'docs' && <Docs />}
      {page === 'tasks' && <Tasks tasks={tasks} setTasks={setTasks} />}
      {page === 'calendar' && <Calendar />}
      {page === 'chat' && <Chat seed={seed} clearSeed={() => setSeed('')} />}
      {page === 'profile' && <Profile profile={profile} setProfile={setProfile} onLogout={signOut} />}
      {page === 'settings' && <Settings />}
    </Shell>
  )
}
