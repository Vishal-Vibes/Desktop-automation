import { useEffect, useRef, useState } from 'react'
import { Button, Card, Empty, ErrorNote, Field, Icon, IconTile, Tag, ACCENT, cn, inputCls, Spinner } from '../ui'
import { askDocument, deleteDocument, getDocument, listDocuments, uploadDocument, type DocumentDetail, type DocumentRecord } from '../api'

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function Docs() {
  const [items, setItems] = useState<DocumentRecord[]>([])
  const [selected, setSelected] = useState<DocumentDetail | null>(null)
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<{ text: string; sources: string[] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [asking, setAsking] = useState(false)
  const [drag, setDrag] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const refresh = async () => {
    setLoading(true); setError('')
    try { setItems(await listDocuments()) }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load documents.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [])

  const openDocument = async (item: DocumentRecord) => {
    setError(''); setAnswer(null)
    try { setSelected(await getDocument(item.id)) }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not open this document.') }
  }

  const receiveFile = async (file?: File) => {
    if (!file) return
    const ext = file.name.split('.').pop()?.toLowerCase()
    if (!['pdf', 'docx'].includes(ext || '')) { setError('Only PDF and DOCX files are supported.'); return }
    if (file.size > 15 * 1024 * 1024) { setError('Maximum upload size is 15 MB.'); return }
    setUploading(true); setError(''); setNotice('')
    try {
      const uploaded = await uploadDocument(file)
      setNotice(`Uploaded and extracted ${uploaded.source_count} source sections from ${uploaded.original_name}.`)
      await refresh()
      await openDocument(uploaded)
    } catch (err) { setError(err instanceof Error ? err.message : 'The document upload failed.') }
    finally { setUploading(false); if (input.current) input.current.value = '' }
  }

  const ask = async (text: string) => {
    if (!selected || !text.trim()) return
    setAsking(true); setError(''); setAnswer(null)
    try {
      const result = await askDocument(selected.id, text.trim())
      setAnswer({ text: result.answer, sources: result.sources })
    } catch (err) { setError(err instanceof Error ? err.message : 'Document question failed.') }
    finally { setAsking(false) }
  }

  const remove = async () => {
    if (!selected) return
    const confirmed = window.confirm(`Delete ${selected.original_name} and its locally extracted text?`)
    if (!confirmed) return
    try {
      await deleteDocument(selected.id)
      setSelected(null); setAnswer(null); setNotice('Document and extracted text were deleted from local storage.')
      await refresh()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not delete document.') }
  }

  return (
    <div className="max-w-[1280px] mx-auto space-y-4">
      <div><h1 className="text-3xl font-extrabold text-white">Document Assistant</h1><p className="text-white/90 mt-1">Upload local PDF/DOCX files, extract text, then ask questions with document references.</p></div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {notice && <p role="status" className="rounded-lg border border-[#BDE8D5] bg-[#ECFDF5] text-[#075D43] px-3 py-2 text-sm">{notice}</p>}
      <div className="grid grid-cols-[320px_1fr] gap-5 items-start">
        <div className="space-y-4">
          <div onDragOver={(event) => { event.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={(event) => { event.preventDefault(); setDrag(false); void receiveFile(event.dataTransfer.files?.[0]) }}
            onClick={() => input.current?.click()} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') input.current?.click() }}
            className={cn('card border-2 border-dashed p-5 flex flex-col items-center text-center gap-3 cursor-pointer transition', drag ? '!border-[#0FB5A6] !bg-[#E6FBF8]' : 'border-[#9fdcd5] hover:bg-white')} style={{ borderTop: `4px solid ${ACCENT.docs}` }}>
            {uploading ? <Spinner s={30} /> : <IconTile n="upload" color={ACCENT.docs} s={48} />}
            <div><p className="font-bold">{uploading ? 'Uploading and extracting text…' : drag ? 'Drop the file to upload' : 'Upload a document'}</p><p className="text-sm text-[#5b5680] mt-1">PDF or DOCX · Max 15 MB · Text-based files only</p></div>
            <Button variant="secondary" disabled={uploading}>Browse files</Button>
            <input ref={input} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden" onChange={(event) => void receiveFile(event.target.files?.[0])} />
          </div>
          <Card className="p-3">
            <div className="flex items-center justify-between px-2 py-1"><h2 className="font-bold">Your documents</h2><Button variant="ghost" icon="refresh" onClick={refresh} loading={loading} /></div>
            {loading ? <p className="p-3 text-sm text-[#5b5680]">Loading documents…</p> : items.length === 0 ? <Empty icon="doc" title="No documents yet" hint="Upload a PDF or DOCX to begin." /> :
              <div className="space-y-1 mt-2">{items.map((item) => <button key={item.id} onClick={() => void openDocument(item)} className={cn('w-full rounded-xl p-3 flex gap-3 items-center text-left transition', selected?.id === item.id ? 'bg-[#E6FBF8]' : 'hover:bg-[#F6F3FD')}>
                <IconTile n="doc" color={ACCENT.docs} s={36} />
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold truncate">{item.original_name}</span><span className="block text-xs text-[#5b5680] mt-0.5">{item.extension.toUpperCase()} · {formatSize(item.size_bytes)} · {item.source_count} sections</span></span>
              </button>)}</div>}
          </Card>
          <Card className="p-4 text-xs text-[#5b5680] leading-relaxed">Files are stored on this computer under backend/data/documents. OCR for scanned PDFs is not enabled. AI questions require the local backend AI key. The assistant cites only source sections extracted from the uploaded file.</Card>
        </div>
        <Card accent={ACCENT.docs} className="p-6 min-h-[430px]">
          {!selected ? <Empty icon="doc" title="Select a document" hint="Select an existing file or upload one to preview extracted text and ask questions." /> : <>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="text-xs uppercase font-bold text-[#5b5680]">Document preview</p><h2 className="text-xl font-bold break-words mt-1">{selected.original_name}</h2><p className="text-xs text-[#5b5680] mt-1">{formatSize(selected.size_bytes)} · {selected.source_count} source sections · Uploaded {formatDate(selected.created_at)}</p></div>
              <div className="flex items-center gap-2"><Tag tone={selected.extension === 'pdf' ? 'red' : 'violet'}>{selected.extension.toUpperCase()}</Tag><Button variant="danger" icon="trash" onClick={remove}>Delete</Button></div>
            </div>
            <div className="mt-4 space-y-3">
              {selected.preview.map((source) => <div key={source.reference} className="rounded-xl bg-[#F3F1FA] border border-[#ECE8F7] p-4"><p className="text-xs font-bold text-[#4A15B0]">{source.reference}</p><p className="text-sm whitespace-pre-wrap mt-2">{source.text}</p></div>)}
            </div>
            <hr className="my-5 border-[#ECE8F7]" />
            <h3 className="font-bold mb-2">Ask this document</h3>
            <form onSubmit={(event) => { event.preventDefault(); void ask(question) }} className="flex gap-2"><input className={cn(inputCls, 'flex-1')} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about a rule, deadline, process or section…" /><Button type="submit" icon="send" loading={asking}>Ask</Button></form>
            {answer && <div className="mt-4 rounded-xl border border-[#B7A3E5] bg-[#F5F0FF] p-4"><p className="text-xs font-bold uppercase tracking-wide text-[#4A15B0]">AI answer · verify against the source</p><p className="text-sm mt-2 whitespace-pre-wrap">{answer.text}</p>{answer.sources.length > 0 && <div className="flex gap-2 flex-wrap mt-3">{answer.sources.map((source) => <Tag key={source} tone="green">{source}</Tag>)}</div>}</div>}
          </>}
        </Card>
      </div>
    </div>
  )
}
