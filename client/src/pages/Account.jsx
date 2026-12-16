import { useEffect, useState } from 'react'
import { LogIn, UserPlus, LogOut, UploadCloud, Trash2, Link2, Shield } from 'lucide-react'

const API = '/api'

async function api(path, opts={}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers||{}) },
    credentials: 'include',
    ...opts,
  })
  const data = await res.json().catch(()=> ({}))
  if (!res.ok) throw new Error(data.error || 'Request failed')
  return data
}

export default function Account() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [photos, setPhotos] = useState([])
  const [busy, setBusy] = useState(false)

  async function refresh() {
    setLoading(true)
    try {
      const me = await api('/auth/me')
      setUser(me.user)
      if (me.user) {
        const p = await api('/photos')
        setPhotos(p.photos || [])
      } else {
        setPhotos([])
      }
    } catch (e) { /* server may be off */ }
    finally { setLoading(false) }
  }
  useEffect(() => { refresh() }, [])

  async function submit(e) {
    e.preventDefault(); setError(''); setNotice(''); setBusy(true)
    try {
      const path = mode === 'login' ? '/auth/login' : '/auth/register'
      const data = await api(path, { method:'POST', body: JSON.stringify({ email, password }) })
      setUser(data.user); setPassword(''); setNotice(mode==='login'?'Welcome back.':'Account created.')
      const p = await api('/photos'); setPhotos(p.photos||[])
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  async function logout() {
    await api('/auth/logout', { method:'POST' })
    setUser(null); setPhotos([]); setNotice('Signed out.')
  }

  async function uploadFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setError(''); setNotice('')
    const fd = new FormData()
    fd.append('photo', file)
    try {
      const res = await fetch(API + '/photos', { method:'POST', body: fd, credentials:'include' })
      const data = await res.json().catch(()=> ({}))
      if (!res.ok) throw new Error(data.error || 'Upload failed')
      setNotice('Saved to your account.')
      const p = await api('/photos'); setPhotos(p.photos||[])
    } catch (err) { setError(err.message) }
    finally { e.target.value = '' }
  }

  async function delPhoto(id) {
    if (!confirm('Delete this photo from your account?')) return
    await api(`/photos/${id}`, { method:'DELETE' })
    setPhotos(prev => prev.filter(p => p.id !== id))
  }

  async function sharePhoto(id) {
    setError(''); setNotice('')
    try {
      const data = await api(`/photos/${id}/share`, { method:'POST' })
      const full = window.location.origin + data.share.url
      await navigator.clipboard?.writeText(full)
      setNotice(`Share link created (expires in 7 days). ${navigator.clipboard ? 'Copied to clipboard.' : ''} ${full}`)
    } catch (e) { setError(e.message) }
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <p className="text-xs tracking-[0.3em] uppercase text-inkSoft mb-2">Optional account</p>
        <h1 className="font-display text-3xl sm:text-4xl text-ink">Save across devices</h1>
        <p className="text-inkSoft mt-2 max-w-2xl">Accounts are optional. The booth works fully without one. If you sign in, you can back up finished strips to the local server and create expiring share links.</p>
      </div>

      {error && <div className="mb-4 p-3 rounded-xl bg-[#f8ecee] text-[#8a3f4a] border border-[#efcfd5] text-sm">{error}</div>}
      {notice && <div className="mb-4 p-3 rounded-xl bg-sage/30 text-ink border border-sage text-sm break-words">{notice}</div>}

      {loading ? <p className="text-inkSoft">Loading…</p> : !user ? (
        <div className="grid lg:grid-cols-[0.9fr_1.1fr] gap-6 items-start">
          <section className="booth-panel p-6 sm:p-7">
            <div className="flex gap-2 mb-5">
              <button onClick={()=>setMode('login')} className={`px-4 py-2 rounded-full text-sm border ${mode==='login'?'bg-ink text-cream border-ink':'border-ink/15'}`}>Sign in</button>
              <button onClick={()=>setMode('register')} className={`px-4 py-2 rounded-full text-sm border ${mode==='register'?'bg-ink text-cream border-ink':'border-ink/15'}`}>Create account</button>
            </div>
            <form onSubmit={submit} className="space-y-4">
              <label className="block">
                <span className="text-sm font-medium">Email</span>
                <input type="email" required value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 w-full px-4 py-3 rounded-xl border border-ink/15 bg-white" />
              </label>
              <label className="block">
                <span className="text-sm font-medium">Password</span>
                <input type="password" required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full px-4 py-3 rounded-xl border border-ink/15 bg-white" />
                <span className="text-xs text-inkSoft mt-1 block">At least 8 characters.</span>
              </label>
              <button disabled={busy} className="w-full inline-flex items-center justify-center gap-2 bg-ink text-cream px-5 py-3.5 rounded-full font-medium hover:bg-ink/90 disabled:opacity-50">
                {mode==='login' ? <LogIn size={18}/> : <UserPlus size={18}/>} {busy ? 'Please wait…' : (mode==='login' ? 'Sign in' : 'Create account')}
              </button>
            </form>
            <p className="text-xs text-inkSoft mt-4">Server must be running for account features. Guest mode always works.</p>
          </section>
          <section className="booth-panel p-6 sm:p-7">
            <h2 className="font-display text-2xl mb-4">What account backup means</h2>
            <ul className="space-y-3 text-sm text-inkSoft">
              <li className="flex gap-3"><Shield size={18} className="text-ink mt-0.5 shrink-0"/><span><span className="text-ink font-medium">Private by default.</span> Your saved strips are only visible to you when signed in.</span></li>
              <li className="flex gap-3"><UploadCloud size={18} className="text-ink mt-0.5 shrink-0"/><span><span className="text-ink font-medium">Manual only.</span> Nothing uploads automatically. You choose what to back up.</span></li>
              <li className="flex gap-3"><Link2 size={18} className="text-ink mt-0.5 shrink-0"/><span><span className="text-ink font-medium">Expiring share links.</span> Share links are revocable and expire after 7 days. Localhost links only work on your machine.</span></li>
            </ul>
          </section>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[0.7fr_1.3fr] gap-6 items-start">
          <section className="booth-panel p-6">
            <p className="text-sm text-inkSoft">Signed in as</p>
            <p className="font-medium text-ink mt-1 break-words">{user.email}</p>
            <div className="mt-5 space-y-3">
              <label className="inline-flex w-full items-center justify-center gap-2 bg-ink text-cream px-5 py-3 rounded-full font-medium hover:bg-ink/90 cursor-pointer">
                <UploadCloud size={18}/> Upload a strip
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={uploadFile} />
              </label>
              <button onClick={logout} className="w-full inline-flex items-center justify-center gap-2 bg-white border border-ink/15 px-5 py-3 rounded-full font-medium hover:bg-ink/5">
                <LogOut size={18}/> Sign out
              </button>
            </div>
          </section>
          <section className="booth-panel p-6">
            <h2 className="font-display text-2xl mb-4">Your account gallery</h2>
            {photos.length === 0 ? <p className="text-inkSoft text-sm">No backed-up strips yet.</p> : (
              <div className="grid sm:grid-cols-2 gap-4">
                {photos.map(p => (
                  <div key={p.id} className="border border-ink/10 rounded-2xl p-3 bg-cream/40">
                    <div className="aspect-[4/5] bg-[#e8e1da] rounded-xl overflow-hidden mb-3">
                      <img src={`${API}/photos/${p.id}/file`} alt={p.caption || 'Saved strip'} className="w-full h-full object-contain bg-[#f3eeea]" loading="lazy" />
                    </div>
                    <p className="text-sm font-medium truncate">{p.caption || 'Untitled strip'}</p>
                    <p className="text-xs text-inkSoft">{new Date(p.created_at).toLocaleString()}</p>
                    <div className="mt-3 flex gap-2">
                      <button onClick={()=>sharePhoto(p.id)} className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-full border border-ink/15 text-sm hover:bg-ink/5"><Link2 size={14}/>Share</button>
                      <button onClick={()=>delPhoto(p.id)} className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-full border border-ink/15 text-sm hover:bg-[#f8ecee] hover:text-[#8a3f4a]" aria-label="Delete"><Trash2 size={14}/></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  )
}
