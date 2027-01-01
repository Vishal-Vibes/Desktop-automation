import { useEffect, useRef, useState } from 'react'
import { Button, Card, Icon, IconTile, Spinner, ACCENT, cn, ErrorNote } from '../ui'
import { askAssistant } from '../api'

type Msg = { role: 'user' | 'ai'; text: string }
const prompts = ['Help me prioritize my pending tasks', 'Draft a circular for a department meeting', 'Summarize an email and identify action items']

export default function Chat({ seed, clearSeed }: { seed: string; clearSeed: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, busy])
  const send = async (query: string) => {
    const clean = query.trim()
    if (!clean || busy) return
    setMsgs((current) => [...current, { role: 'user', text: clean }])
    setText(''); setBusy(true); setError('')
    try {
      const result = await askAssistant(clean)
      setMsgs((current) => [...current, { role: 'ai', text: result.answer }])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The assistant request failed.')
    } finally { setBusy(false) }
  }

  useEffect(() => {
    if (seed) { void send(seed); clearSeed() }
  }, [seed])

  const copy = async (value: string) => {
    try { await navigator.clipboard.writeText(value) } catch { setError('Clipboard access is unavailable in this browser.') }
  }

  return (
    <div className="max-w-[1280px] mx-auto h-full grid grid-cols-[270px_1fr] gap-4" style={{ minHeight: 'calc(100vh - 140px)' }}>
      <Card className="p-4 flex flex-col">
        <IconTile n="shield" color={ACCENT.chat} s={42} />
        <h2 className="font-bold mt-3">Assistant boundaries</h2>
        <p className="text-sm text-[#5b5680] mt-2 leading-relaxed">The chat assistant can draft and explain. It cannot send email, access files or create calendar events from this chat.</p>
        <div className="mt-4 rounded-xl bg-[#F4F0FC] p-3 text-xs text-[#4d4875]">AI answers require a configured backend API key. Verify important information before acting on it.</div>
      </Card>
      <Card accent={ACCENT.chat} className="flex flex-col">
        <div className="flex-1 overflow-y-auto scroll-thin p-6 space-y-4" style={{ maxHeight: 'calc(100vh - 290px)' }}>
          {msgs.length === 0 && <div className="grid place-items-center text-center py-10">
            <IconTile n="spark" color={ACCENT.chat} s={56} />
            <h2 className="text-2xl font-bold mt-4">How can I help?</h2>
            <p className="text-[#4d4875] mt-1">Ask for help with a faculty workflow or a draft.</p>
            <div className="flex flex-wrap justify-center gap-2 mt-5">{prompts.map((prompt) => <button key={prompt} onClick={() => void send(prompt)} className="h-10 px-4 rounded-full border border-[#CFC8E8] bg-white text-sm font-semibold hover:bg-[#EADFFF] transition">{prompt}</button>)}</div>
          </div>}
          {msgs.map((message, index) => message.role === 'user' ? (
            <div key={index} className="flex justify-end"><p className="max-w-[70%] rounded-2xl rounded-br-md bg-[#7B2FF7] text-white px-4 py-2.5 text-sm whitespace-pre-wrap">{message.text}</p></div>
          ) : (
            <div key={index} className="flex gap-3"><IconTile n="spark" color={ACCENT.chat} s={34} />
              <div className="max-w-[80%]"><div className="rounded-2xl rounded-tl-md bg-[#F3F1FA] px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed">{message.text}</div>
                <Button variant="ghost" icon="copy" className="h-8 px-2.5 text-xs mt-1" onClick={() => void copy(message.text)}>Copy</Button>
              </div>
            </div>
          ))}
          {busy && <div className="flex items-center gap-2 text-sm text-[#4d4875]"><Spinner />Sarvy is thinking…</div>}
          <div ref={endRef} />
        </div>
        {error && <div className="px-4"><ErrorNote>{error}</ErrorNote></div>}
        <div className="p-4 border-t border-[#ECE8F7]">
          {msgs.length > 0 && <div className="flex gap-2 mb-3 flex-wrap">{prompts.map((prompt) => <button key={prompt} onClick={() => void send(prompt)} className="h-8 px-3 rounded-full border border-[#CFC8E8] text-xs font-semibold hover:bg-[#EADFFF]">{prompt}</button>)}</div>}
          <form onSubmit={(event) => { event.preventDefault(); void send(text) }} className="flex gap-2">
            <input value={text} onChange={(event) => setText(event.target.value)} aria-label="Message" placeholder="Ask your faculty assistant…" className="flex-1 h-11 rounded-[10px] border border-[#CFC8E8] px-4 text-sm outline-none focus:border-[#7B2FF7] placeholder:text-[#6f6a93]" />
            <Button className="h-11" loading={busy}>Send<Icon n="send" s={16} /></Button>
          </form>
        </div>
      </Card>
    </div>
  )
}
