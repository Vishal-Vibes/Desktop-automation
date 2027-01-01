import { useEffect, useMemo, useState } from 'react'
import { Button, Card, Empty, Icon, Tag, ACCENT, cn, ErrorNote } from '../ui'
import {
  acceptSuggestion, analyzeEmail, connectGmail, draftReply, getGmailStatus,
  listEmails, listSuggestions, rejectSuggestion, syncGmail,
  type ApiEmail, type TaskSuggestion,
} from '../api'

const cats = ['All', 'Action required', 'Information', 'Announcement', 'Other'] as const
type Tone = 'formal' | 'friendly' | 'brief'

function categoryLabel(value: string) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}
function dateLabel(value: string | null) {
  if (!value) return 'Date unavailable'
  return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

export default function Email() {
  const [items, setItems] = useState<ApiEmail[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [category, setCategory] = useState<(typeof cats)[number]>('All')
  const [gmail, setGmail] = useState<{ connected: boolean; credentials_file_present: boolean; warning?: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<'connect' | 'sync' | 'analyze' | 'draft' | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [suggestions, setSuggestions] = useState<TaskSuggestion[]>([])
  const [tone, setTone] = useState<Tone>('formal')
  const [draft, setDraft] = useState('')

  const selected = useMemo(() => items.find((item) => item.id === selectedId) ?? null, [items, selectedId])
  const visible = items.filter((item) => category === 'All' || categoryLabel(item.category) === category)

  const refresh = async () => {
    setLoading(true); setError('')
    try {
      const [mail, status] = await Promise.all([listEmails(), getGmailStatus()])
      setItems(mail)
      setGmail(status)
      setSelectedId((current) => current && mail.some((item) => item.id === current) ? current : mail[0]?.id ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the inbox.')
    } finally { setLoading(false) }
  }

  useEffect(() => { void refresh() }, [])
  useEffect(() => {
    setSuggestions([]); setDraft(''); setNotice('')
    if (!selectedId) return
    void listSuggestions(selectedId).then(setSuggestions).catch(() => setSuggestions([]))
  }, [selectedId])

  const handleConnect = async () => {
    setBusy('connect'); setError(''); setNotice('')
    try {
      const result = await connectGmail()
      setNotice(`Connected ${result.account}. Gmail access is read-only.`)
      await refresh()
      setBusy('sync')
      const sync = await syncGmail()
      setNotice(`Gmail sync complete: ${sync.inserted} new, ${sync.duplicates_skipped} duplicates skipped.`)
      await refresh()
    } catch (err) { setError(err instanceof Error ? err.message : 'Gmail connection failed.') }
    finally { setBusy(null) }
  }

  const handleSync = async () => {
    setBusy('sync'); setError(''); setNotice('')
    try {
      const result = await syncGmail()
      setNotice(`Sync complete: ${result.inserted} new messages; ${result.duplicates_skipped} duplicates skipped.`)
      await refresh()
    } catch (err) { setError(err instanceof Error ? err.message : 'Gmail sync failed.') }
    finally { setBusy(null) }
  }

  const handleAnalyze = async () => {
    if (!selected) return
    setBusy('analyze'); setError(''); setNotice('')
    try {
      const result = await analyzeEmail(selected.id)
      setItems((current) => current.map((item) => item.id === selected.id
        ? { ...item, category: result.category, priority: result.priority, summary: result.summary, analysis_status: 'completed' }
        : item))
      setSuggestions(result.suggested_tasks)
      setNotice('Analysis complete. Suggested tasks are waiting for your review.')
    } catch (err) { setError(err instanceof Error ? err.message : 'Email analysis failed.') }
    finally { setBusy(null) }
  }

  const reviewSuggestion = async (suggestion: TaskSuggestion, accept: boolean) => {
    setError('')
    try {
      if (accept) {
        await acceptSuggestion(suggestion.id)
        setNotice('Task saved to your task list.')
      } else {
        await rejectSuggestion(suggestion.id)
        setNotice('Suggestion dismissed.')
      }
      setSuggestions((current) => current.map((item) => item.id === suggestion.id ? { ...item, status: accept ? 'accepted' : 'rejected' } : item))
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update the suggestion.') }
  }

  const handleDraft = async () => {
    if (!selected) return
    setBusy('draft'); setError(''); setDraft('')
    try {
      const result = await draftReply(selected.id, tone)
      setDraft(result.draft)
      setNotice(result.notice)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not generate a reply draft.') }
    finally { setBusy(null) }
  }

  const priorityTone = selected?.priority === 'high' ? 'red' : selected?.priority === 'low' ? 'green' : 'amber'

  return (
    <div className="max-w-[1280px] mx-auto">
      <div className="flex items-center justify-between gap-4 mb-4">
        <div><h1 className="text-3xl font-extrabold text-white">Email Assistant</h1><p className="text-white/90 text-sm mt-1">Read-only Gmail sync, evidence-based analysis and draft-only replies.</p></div>
        <div className="flex gap-2">
          {gmail?.connected
            ? <Button variant="secondary" icon="refresh" loading={busy === 'sync'} onClick={handleSync}>Sync inbox</Button>
            : <Button icon="mail" loading={busy === 'connect'} onClick={handleConnect}>Connect Gmail</Button>}
        </div>
      </div>
      {error && <div className="mb-3"><ErrorNote>{error}</ErrorNote></div>}
      {notice && <p role="status" className="mb-3 rounded-lg border border-[#BDE8D5] bg-[#ECFDF5] text-[#075D43] px-3 py-2 text-sm">{notice}</p>}
      {gmail && !gmail.connected && (
        <Card className="p-4 mb-4">
          <p className="font-semibold">Gmail is not connected.</p>
          <p className="text-sm text-[#5b5680] mt-1">{gmail.credentials_file_present ? 'Connect the Google account to authorize read-only inbox access.' : 'Add your Google OAuth Desktop client file as backend/credentials.json, then restart the backend.'}</p>
          {gmail.warning && <p className="text-xs text-[#8A1F1F] mt-2">{gmail.warning}</p>}
        </Card>
      )}
      <div className="grid grid-cols-[210px_320px_1fr] gap-4 items-start">
        <Card accent={ACCENT.email} className="p-3">
          <p className="px-3 py-2 text-xs font-bold uppercase tracking-wide text-[#5b5680]">Inbox filters</p>
          {cats.map((cat) => (
            <button key={cat} onClick={() => setCategory(cat)} className={cn('w-full flex justify-between items-center px-3 h-10 rounded-lg text-sm font-medium transition', category === cat ? 'bg-[#EFEAFB] text-[#3b1a8f]' : 'hover:bg-[#F6F3FD]')}>
              {cat}<span className="text-xs text-[#5b5680]">{cat === 'All' ? items.length : items.filter((item) => categoryLabel(item.category) === cat).length}</span>
            </button>
          ))}
          <div className="mt-4 px-3 text-xs text-[#5b5680] leading-relaxed">Sent mail and outbound sending are intentionally disabled in this MVP.</div>
        </Card>
        <Card className="p-2 max-h-[calc(100vh-220px)] overflow-y-auto scroll-thin">
          {loading ? <p className="p-4 text-sm text-[#5b5680]">Loading inbox…</p>
            : visible.length === 0 ? <Empty icon="mail" title="No emails found" hint="Connect Gmail and sync your inbox to load real messages." />
            : visible.map((mail) => (
              <button key={mail.id} onClick={() => setSelectedId(mail.id)} className={cn('w-full text-left p-3 rounded-xl transition border-l-4', selectedId === mail.id ? 'bg-[#FFF1F1] border-[#FF6B6B]' : 'border-transparent hover:bg-[#F6F3FD]')}>
                <div className="flex justify-between gap-2 text-sm"><span className="font-semibold truncate">{mail.sender}</span><span className="text-xs text-[#5b5680] shrink-0">{dateLabel(mail.received_at)}</span></div>
                <p className="text-sm font-semibold truncate mt-1">{mail.subject}</p>
                <p className="text-xs text-[#5b5680] line-clamp-2 mt-1">{mail.snippet}</p>
                <div className="mt-2 flex gap-1.5 flex-wrap"><Tag>{categoryLabel(mail.category)}</Tag><Tag tone={mail.priority === 'high' ? 'red' : 'neutral'}>{categoryLabel(mail.priority)} priority</Tag></div>
              </button>
            ))}
        </Card>
        <Card accent={ACCENT.email} className="p-6 max-h-[calc(100vh-220px)] overflow-y-auto scroll-thin">
          {!selected ? <Empty icon="mail" title="Select an email" hint="Choose a message from the inbox to inspect and analyze it." /> : <>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0"><h2 className="text-xl font-bold">{selected.subject}</h2><p className="text-sm text-[#4d4875] mt-1 break-all">{selected.sender} · {dateLabel(selected.received_at)}</p></div>
              <Button variant="secondary" icon="spark" loading={busy === 'analyze'} onClick={handleAnalyze}>Analyze</Button>
            </div>
            {selected.summary && <div className="mt-4 rounded-xl bg-[#F1EAFF] border border-[#D9C8FF] p-4">
              <p className="font-bold text-sm text-[#4A15B0] flex items-center gap-2"><Icon n="spark" s={16} />AI summary</p>
              <p className="mt-2 text-sm whitespace-pre-wrap">{selected.summary}</p>
              <div className="mt-2 flex gap-2"><Tag>{categoryLabel(selected.category)}</Tag><Tag tone={priorityTone}>{categoryLabel(selected.priority)} priority</Tag></div>
            </div>}
            <div className="mt-5 text-[15px] leading-relaxed text-[#2c2750] whitespace-pre-wrap break-words">{selected.body_text || selected.snippet || 'No plain-text message body was available.'}</div>
            {suggestions.length > 0 && <section className="mt-5">
              <h3 className="font-bold mb-2">Suggested tasks · review required</h3>
              <div className="space-y-2">{suggestions.map((suggestion) => (
                <div key={suggestion.id} className="rounded-xl border border-[#D9D3EA] p-3">
                  <div className="flex items-center justify-between gap-2"><p className="font-semibold text-sm">{suggestion.title}</p><Tag tone={suggestion.status === 'accepted' ? 'green' : suggestion.status === 'rejected' ? 'red' : 'amber'}>{categoryLabel(suggestion.status)}</Tag></div>
                  {suggestion.description && <p className="text-sm text-[#4d4875] mt-1">{suggestion.description}</p>}
                  <blockquote className="mt-2 pl-3 border-l-2 border-[#7B2FF7] text-xs text-[#5b5680]">“{suggestion.evidence}”</blockquote>
                  {suggestion.due_at && <p className="text-xs mt-2">Explicit deadline: {suggestion.due_at}</p>}
                  {suggestion.status === 'pending' && <div className="flex gap-2 mt-3"><Button size="sm" onClick={() => reviewSuggestion(suggestion, true)}>Add task</Button><Button size="sm" variant="secondary" onClick={() => reviewSuggestion(suggestion, false)}>Dismiss</Button></div>}
                </div>
              ))}</div>
            </section>}
            <hr className="my-5 border-[#ECE8F7]" />
            <div className="flex items-center gap-2 flex-wrap"><p className="font-bold mr-2">Draft a reply</p>
              {(['formal', 'friendly', 'brief'] as Tone[]).map((item) => <button key={item} onClick={() => setTone(item)} aria-pressed={tone === item} className={cn('h-8 px-3 rounded-full text-xs font-semibold border capitalize', tone === item ? 'bg-[#2a1060] text-white border-[#2a1060]' : 'bg-white border-[#CFC8E8]')}>{item}</button>)}
              <Button icon="spark" className="ml-auto" loading={busy === 'draft'} onClick={handleDraft}>Generate draft</Button>
            </div>
            {draft && <div className="mt-3 rounded-xl border border-[#CFC8E8] p-4">
              <pre className="whitespace-pre-wrap text-sm font-[inherit] text-[#2c2750]">{draft}</pre>
              <div className="flex gap-2 mt-3"><Button variant="secondary" icon="copy" onClick={() => navigator.clipboard?.writeText(draft)}>Copy draft</Button><span className="text-xs text-[#5b5680] self-center">Not sent. Review before using.</span></div>
            </div>}
          </>}
        </Card>
      </div>
    </div>
  )
}
