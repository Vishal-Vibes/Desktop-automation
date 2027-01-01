import { useEffect, useState } from 'react'
import { Button, Card, Empty, ErrorNote, Field, Icon, Tag, inputCls, ACCENT } from '../ui'
import { approveCalendarProposal, createCalendarProposal, listCalendarProposals, rejectCalendarProposal, type CalendarProposal } from '../api'

function localDate() {
  const value = new Date()
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}
function displayTime(value: string) {
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}
function statusTone(status: CalendarProposal['status']) {
  if (status === 'created' || status === 'approved') return 'green'
  if (status === 'rejected' || status === 'failed') return 'red'
  if (status === 'pending_approval') return 'amber'
  return 'neutral'
}

export default function Calendar() {
  const [items, setItems] = useState<CalendarProposal[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState(localDate())
  const [startTime, setStartTime] = useState('10:00')
  const [endTime, setEndTime] = useState('10:30')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [workingId, setWorkingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const refresh = async () => {
    setLoading(true); setError('')
    try { setItems(await listCalendarProposals()) }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load calendar proposals.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim()) { setError('Enter a title for this calendar proposal.'); return }
    const start = new Date(`${date}T${startTime}:00+05:30`)
    const end = new Date(`${date}T${endTime}:00+05:30`)
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      setError('The end time must be later than the start time.')
      return
    }
    setSaving(true); setError(''); setNotice('')
    try {
      await createCalendarProposal({
        title: title.trim(),
        description: description.trim(),
        start_at: `${date}T${startTime}:00+05:30`,
        end_at: `${date}T${endTime}:00+05:30`,
        timezone: 'Asia/Kolkata',
      })
      setTitle(''); setDescription('')
      setNotice('Proposal saved. No Google Calendar event has been created yet.')
      await refresh()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save calendar proposal.') }
    finally { setSaving(false) }
  }

  const review = async (proposal: CalendarProposal, approve: boolean) => {
    setWorkingId(proposal.id); setError(''); setNotice('')
    try {
      if (approve) {
        const result = await approveCalendarProposal(proposal.id)
        setNotice(`Approved and created the Google Calendar event. Event ID: ${result.event_id}`)
      } else {
        await rejectCalendarProposal(proposal.id)
        setNotice('Calendar proposal rejected. No event was created.')
      }
      await refresh()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update calendar proposal.') }
    finally { setWorkingId(null) }
  }

  return (
    <div className="max-w-[1180px] mx-auto space-y-5">
      <div><h1 className="text-3xl font-extrabold text-white">Calendar & Approvals</h1><p className="text-white mt-1">Review proposed events. Google Calendar is changed only after an explicit approval.</p></div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {notice && <p role="status" className="rounded-lg border border-[#BDE8D5] bg-[#ECFDF5] text-[#075D43] px-3 py-2 text-sm">{notice}</p>}
      <Card accent={ACCENT.tasks} className="p-5">
        <h2 className="font-bold text-lg mb-3">Create a calendar proposal</h2>
        <form onSubmit={submit} className="grid grid-cols-2 gap-3">
          <Field label="Event title"><input className={inputCls} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Department review meeting" /></Field>
          <Field label="Date"><input type="date" className={inputCls} value={date} onChange={(event) => setDate(event.target.value)} /></Field>
          <Field label="Start time (IST)"><input type="time" className={inputCls} value={startTime} onChange={(event) => setStartTime(event.target.value)} /></Field>
          <Field label="End time (IST)"><input type="time" className={inputCls} value={endTime} onChange={(event) => setEndTime(event.target.value)} /></Field>
          <div className="col-span-2"><Field label="Description"><textarea className={`${inputCls} min-h-20 py-2 resize-y`} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Agenda or preparation notes…" /></Field></div>
          <div className="col-span-2 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-[#5b5680]">Saving creates a pending proposal only. It does not write to Google Calendar.</p><Button type="submit" icon="plus" loading={saving}>Save proposal</Button></div>
        </form>
      </Card>
      <Card className="p-3">
        <div className="flex items-center justify-between p-2"><h2 className="font-bold text-lg">Proposals</h2><Button variant="secondary" icon="refresh" loading={loading} onClick={refresh}>Refresh</Button></div>
        {loading ? <p className="p-4 text-sm text-[#5b5680]">Loading proposals…</p> : items.length === 0 ? <Empty icon="cal" title="No calendar proposals" hint="Create a proposal above. You will be asked to approve it before an event is added to Google Calendar." /> :
          <div className="divide-y divide-[#ECE8F7]">{items.map((item) => (
            <div key={item.id} className="p-4 flex flex-col md:flex-row md:items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFF0C2] text-[#6B4A00] grid place-items-center shrink-0"><Icon n="cal" /></div>
              <div className="flex-1 min-w-0"><div className="flex items-center gap-2 flex-wrap"><p className="font-semibold">{item.title}</p><Tag tone={statusTone(item.status)}>{item.status.replaceAll('_', ' ')}</Tag></div>
                <p className="text-sm text-[#5b5680] mt-1">{displayTime(item.start_at)} – {displayTime(item.end_at)} ({item.timezone})</p>
                {item.description && <p className="text-sm text-[#4d4875] mt-1 whitespace-pre-wrap">{item.description}</p>}
                {item.provider_event_id && <p className="text-xs text-[#5b5680] mt-1">Google event ID: {item.provider_event_id}</p>}
              </div>
              {item.status === 'pending_approval' && <div className="flex gap-2 shrink-0"><Button loading={workingId === item.id} onClick={() => void review(item, true)}>Approve & create</Button><Button variant="secondary" disabled={workingId === item.id} onClick={() => void review(item, false)}>Reject</Button></div>}
            </div>
          ))}</div>}
      </Card>
    </div>
  )
}
