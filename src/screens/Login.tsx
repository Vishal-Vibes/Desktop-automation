import { Backdrop, Button } from '../ui'
import { Logo } from '../Shell'

export default function Login({ onLogin }: { onLogin: () => void }) {
  return (
    <Backdrop variant="sunrise">
      <div className="grid grid-cols-2 h-full">
        <div className="relative flex flex-col justify-between p-14 text-white">
          <div className="flex items-center gap-3"><Logo size={44} /><span className="text-2xl font-extrabold" style={{ fontFamily: 'var(--font-head)' }}>Sarvy</span></div>
          <div className="max-w-xl self-center">
            <h1 className="text-4xl font-extrabold leading-tight">A calmer workspace for faculty work.</h1>
            <p className="mt-4 text-white/90 leading-relaxed">Keep email, action items and follow-ups together while retaining control over every important action.</p>
          </div>
          <p className="text-xs text-white/75">Local development mode</p>
        </div>
        <div className="flex items-center justify-center p-10">
          <div className="card w-full max-w-md p-8">
            <Logo size={48} />
            <h2 className="text-2xl font-extrabold mt-5">Open your workspace</h2>
            <p className="text-sm text-[#5b5680] mt-2 leading-relaxed">This build runs on your own computer and connects to its local assistant service. It does not yet provide multi-user account authentication. Keep your device account secured.</p>
            <Button block className="w-full mt-6 h-12" onClick={onLogin}>Continue in local mode</Button>
            <p className="text-xs text-[#7A7597] mt-4">No sample password is used. Configure authentication before deploying this beyond a trusted local device.</p>
          </div>
        </div>
      </div>
    </Backdrop>
  )
}
