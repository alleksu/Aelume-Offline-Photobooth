import { useEffect, useState } from 'react'
import { Download, Trash2, ImageOff } from 'lucide-react'
import { getAllStrips, deleteStrip } from '../lib/db'
import { downloadBlob, dataUrlToBlob } from '../lib/utils'

export default function GalleryPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true); setError('')
    try { setItems(await getAllStrips()) }
    catch (e) { setError('Could not load your local gallery.') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  async function onDelete(id) {
    if (!confirm('Delete this photo strip from this device?')) return
    await deleteStrip(id)
    setItems(prev => prev.filter(i => i.id !== id))
  }

  function onDownload(item) {
    const blob = dataUrlToBlob(item.dataUrl)
    downloadBlob(blob, `aelume-${item.layoutId || 'strip'}-${item.id.slice(0,8)}.png`)
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <p className="text-xs tracking-[0.3em] uppercase text-inkSoft mb-2">Your keepsakes</p>
        <h1 className="font-display text-3xl sm:text-4xl text-ink">Local gallery</h1>
        <p className="text-inkSoft mt-2 max-w-2xl">These strips are saved in this browser on this device. They are never uploaded automatically.</p>
      </div>

      {error && <div className="mb-4 p-3 rounded-xl bg-[#f8ecee] text-[#8a3f4a] border border-[#efcfd5] text-sm">{error}</div>}
      {loading ? (
        <p className="text-inkSoft">Loading…</p>
      ) : items.length === 0 ? (
        <div className="booth-panel p-10 text-center max-w-lg">
          <ImageOff size={32} className="mx-auto mb-3 text-ink/35" />
          <h2 className="font-display text-2xl mb-2">No saved strips yet</h2>
          <p className="text-inkSoft text-sm">After you make a strip in the booth, choose “Save to local gallery”.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {items.map(item => (
            <article key={item.id} className="booth-panel p-4">
              <div className="bg-cream rounded-xl p-3 border border-ink/10 flex justify-center">
                <img src={item.dataUrl} alt={item.caption ? `Photo strip: ${item.caption}` : 'Saved photo strip'} className="max-h-80 w-auto rounded-[2px] shadow-card" loading="lazy" />
              </div>
              <div className="mt-3">
                <p className="font-medium text-ink truncate">{item.caption || 'Untitled strip'}</p>
                <p className="text-xs text-inkSoft mt-1">{new Date(item.createdAt).toLocaleString()}</p>
              </div>
              <div className="mt-3 flex gap-2">
                <button onClick={()=>onDownload(item)} className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-full bg-ink text-cream text-sm hover:bg-ink/90"><Download size={15}/>Download</button>
                <button onClick={()=>onDelete(item.id)} className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-full border border-ink/15 text-sm hover:bg-[#f8ecee] hover:text-[#8a3f4a]" aria-label="Delete strip"><Trash2 size={15}/></button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  )
}
