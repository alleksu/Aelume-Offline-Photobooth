import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'

export default function ShareView() {
  const { token } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/photos/shared/${token}`)
        const j = await res.json()
        if (!res.ok) throw new Error(j.error || 'Unavailable')
        setData(j.photo)
      } catch (e) { setError(e.message) }
    })()
  }, [token])
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 text-center">
      <p className="text-xs tracking-[0.3em] uppercase text-inkSoft mb-2">Shared from Aelume</p>
      <h1 className="font-display text-3xl text-ink mb-6">A little keepsake</h1>
      {error && <div className="p-4 rounded-xl bg-[#f8ecee] text-[#8a3f4a] border border-[#efcfd5]">{error}</div>}
      {data && (
        <div className="booth-panel p-5 inline-block">
          <img src={data.url} alt={data.caption || 'Shared photo strip'} className="max-h-[70vh] w-auto mx-auto rounded-sm" />
          {data.caption && <p className="font-display text-xl mt-4">{data.caption}</p>}
          <p className="text-xs text-inkSoft mt-2">Link expires {new Date(data.expires_at).toLocaleString()}</p>
        </div>
      )}
    </main>
  )
}
