import { useEffect, useState } from 'react'
import { Backdrop, Button, ErrorNote, Field, inputCls } from '../ui'
import { Logo } from '../Shell'
import { authLogin, authSetup, authStatus } from '../api'

export default function Login({ onLogin }: { onLogin: (token: string) => void }) {
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    authStatus()
      .then((status) => { if (active) setConfigured(status.configured) })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : 'Cannot reach the local backend.') })
    return () => { active = false }
  }, [])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    if (configured === false && password.length < 12) return setError('Use at least 12 characters for the owner password.')
    if (configured === false && password !== confirm) return setError('The passwords do not match.')
    if (!password) return setError('Enter your password.')
    setBusy(true)
    try {
      const session = configured ? await authLogin(password) : await authSetup(password)
      onLogin(session.access_token)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  const ready = configured !== null

  return (
    <Backdrop variant="sunrise">
      <div className="grid grid-cols-2 h-full">
        <div className="relative flex flex-col justify-between p-14 text-white">
          <div className="flex items-center gap-3"><Logo size={44} /><span className="text-2xl font-extrabold" style={{ fontFamily: 'var(--font-head)' }}>Sarvy</span></div>
          <div className="max-w-xl self-center">
            <h1 className="text-4xl font-extrabold leading-tight">A calmer workspace for faculty work.</h1>
            <p className="mt-4 text-white/90 leading-relaxed">Email intelligence, document search, tasks and calendar approvals stay under your control on this computer.</p>
          </div>
          <p className="text-xs text-white/75">Local single-owner workspace · session expires after 12 hours</p>
        </div>
        <div className="flex items-center justify-center p-10">
          <div className="card w-full max-w-md p-8">
            <Logo size={48} />
            <h2 className="text-2xl font-extrabold mt-5">{configured ? 'Welcome back' : 'Secure your workspace'}</h2>
            <p className="text-sm text-[#5b5680] mt-2 leading-relaxed">{configured
              ? 'Enter your local owner password to open the assistant.'
              : 'Create a local owner password. It is stored as an Argon2 password hash, not as plain text.'}</p>
            {!ready && !error && <p className="text-sm text-[#5b5680] mt-4">Checking the local service…</p>}
            <form onSubmit={submit} className="space-y-3 mt-5">
              <Field label="Owner password"><input autoComplete={configured ? 'current-password' : 'new-password'} type="password" className={inputCls} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={configured ? 1 : 12} maxLength={128} /></Field>
              {configured === false && <Field label="Confirm password"><input autoComplete="new-password" type="password" className={inputCls} value={confirm} onChange={(event) => setConfirm(event.target.value)} required minLength={12} maxLength={128} /></Field>}
              {error && <ErrorNote>{error}</ErrorNote>}
              <Button type="submit" className="w-full h-12" loading={busy} disabled={!ready}>{configured ? 'Sign in' : 'Create owner account'}</Button>
            </form>
            <p className="text-xs text-[#7A7597] mt-4">Single-user local authentication is enabled. Multi-user accounts and department roles are not part of this release. Keep the backend bound to 127.0.0.1.</p>
          </div>
        </div>
      </div>
    </Backdrop>
  )
}
