import { useEffect, useState } from 'react'
import { Button, Card, ErrorNote, IconTile, ACCENT, Tag } from '../ui'
import { getGmailStatus } from '../api'

export default function Settings() {
  const [gmail, setGmail] = useState<{ connected: boolean; credentials_file_present: boolean; warning?: string } | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const refresh = async () => {
    setLoading(true); setError('')
    try { setGmail(await getGmailStatus()) }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not read integration status.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [])

  return (
    <div className="max-w-[1000px] mx-auto space-y-5">
      <div><h1 className="text-3xl font-extrabold text-white">Privacy & Settings</h1><p className="text-white mt-1">Review where this build stores information and which actions it can perform.</p></div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid grid-cols-2 gap-5 items-start">
        <Card accent="#0FB5A6" className="p-6">
          <div className="flex items-center gap-3 mb-4"><IconTile n="shield" color="#0FB5A6" /><h2 className="font-bold text-lg">Data handling</h2></div>
          <div className="space-y-4 text-sm">
            <div><p className="font-semibold">Local database</p><p className="text-[#5b5680] mt-1">Emails, tasks, calendar proposals and extracted document text are stored in the local SQLite database under backend/data/ by default. Uploaded source files are stored in backend/data/documents/. These data folders are ignored by Git.</p></div>
            <div><p className="font-semibold">Gmail access</p><p className="text-[#5b5680] mt-1">The integration requests the Gmail read-only scope. It does not send, modify or delete messages.</p></div>
            <div><p className="font-semibold">OAuth credentials</p><p className="text-[#5b5680] mt-1">OAuth tokens are stored through the operating-system credential manager. Google client credentials remain in a local ignored file.</p></div>
            <div><p className="font-semibold">AI provider key</p><p className="text-[#5b5680] mt-1">The AI API key is read by the backend from backend/.env. It is not exposed to the browser.</p></div>
          </div>
        </Card>
        <Card accent={ACCENT.email} className="p-6">
          <div className="flex items-center justify-between gap-3 mb-4"><div className="flex items-center gap-3"><IconTile n="mail" color={ACCENT.email} /><h2 className="font-bold text-lg">Gmail connection</h2></div><Button variant="secondary" loading={loading} onClick={refresh}>Refresh</Button></div>
          {gmail ? <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between"><span>Connection</span><Tag tone={gmail.connected ? 'green' : 'amber'}>{gmail.connected ? 'Connected' : 'Not connected'}</Tag></div>
            <div className="flex items-center justify-between"><span>OAuth client file</span><Tag tone={gmail.credentials_file_present ? 'green' : 'amber'}>{gmail.credentials_file_present ? 'Present' : 'Missing'}</Tag></div>
            <p className="text-[#5b5680]">Permission: gmail.readonly</p>
            {gmail.warning && <p className="text-[#8A1F1F]">{gmail.warning}</p>}
            {!gmail.credentials_file_present && <p className="rounded-lg bg-[#FFF4D6] p-3 text-[#6B4A00]">Place your Google OAuth Desktop client file at backend/credentials.json. Do not upload it to GitHub or share it in chat.</p>}
          </div> : <p className="text-sm text-[#5b5680]">Checking local backend…</p>}
        </Card>
      </div>
      <Card accent={ACCENT.tasks} className="p-6">
        <div className="flex items-center gap-3 mb-4"><IconTile n="lock" color={ACCENT.tasks} /><h2 className="font-bold text-lg">Current release boundaries</h2></div>
        <ul className="list-disc pl-5 space-y-2 text-sm text-[#4d4875]">
          <li>AI task suggestions require faculty review before a task is saved.</li>
          <li>Reply generation creates a draft only. No email is sent.</li>
          <li>Calendar proposals require a separate approval before a Google Calendar event is created.</li>
          <li>OCR for scanned PDFs, multi-user accounts, department roles, backups and data export are not implemented in this build. Uploaded documents can be deleted from the Documents screen.</li>
          <li>Keep the backend bound to 127.0.0.1. This version is not ready to expose to the public internet or multiple users.</li>
        </ul>
      </Card>
      <Card className="p-5">
        <h2 className="font-bold">Local operation</h2>
        <p className="text-sm text-[#5b5680] mt-1">A local owner password protects the API. The password is stored as an Argon2 hash and sessions expire after 12 hours; the session token is held in browser memory and is not persisted across page reloads. This is single-owner local authentication, not multi-user identity or role-based access.</p>
      </Card>
    </div>
  )
}
