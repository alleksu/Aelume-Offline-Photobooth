import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Camera, Upload, Check, ChevronLeft, Download, Save, X, Printer, RotateCcw, ImagePlus, Volume2, VolumeX, SwitchCamera } from 'lucide-react'
import { LAYOUTS, FILTERS, FRAMES, STICKERS, PATTERNS, layoutById, filterById } from '../lib/constants'
import { renderStrip, drawVideoToCanvas } from '../lib/render'
import { uid, todayStr, downloadBlob, fileToDataUrl } from '../lib/utils'
import { saveStrip } from '../lib/db'

const STEPS = ['Setup','Capture','Customize','Print']

function beep(enabled) {
  if (!enabled) return
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const o = ctx.createOscillator(); const g = ctx.createGain()
    o.type='square'; o.frequency.value=900; g.gain.value=0.04
    o.connect(g); g.connect(ctx.destination)
    o.start(); o.stop(ctx.currentTime + 0.06)
    setTimeout(()=>ctx.close(),250)
  } catch {}
}

function isDark(hex) {
  if (!hex) return false
  const h = hex.replace('#','')
  const full = h.length===3 ? h.split('').map(c=>c+c).join('') : h
  const n = parseInt(full,16)
  const r=(n>>16)&255,g=(n>>8)&255,b=n&255
  return (r*299+g*587+b*114)/1000 < 120
}

function Stepper({ step }) {
  return (
    <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm mb-6 flex-wrap">
      {STEPS.map((s,i)=> (
        <div key={s} className="flex items-center gap-2">
          <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] border ${i===step?'bg-ink text-cream border-ink': i<step?'bg-sage text-ink border-sage':'border-ink/20 text-ink/50'}`}>{i<step?'✓':i+1}</span>
          <span className={i===step?'text-ink font-medium':'text-ink/50'}>{s}</span>
          {i<STEPS.length-1 && <span className="w-6 sm:w-10 h-px bg-ink/15 mx-1" />}
        </div>
      ))}
    </div>
  )
}

function FramePattern({ pattern, color }) {
  const dark = isDark(color)
  if (pattern === 'dots') {
    return <div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ backgroundImage: `radial-gradient(${dark?'rgba(255,255,255,0.16)':'rgba(48,43,45,0.12)'} 1.2px, transparent 1.2px)`, backgroundSize: '14px 14px' }} />
  }
  if (pattern === 'stripes') {
    return <div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ backgroundImage: `repeating-linear-gradient(135deg, ${dark?'rgba(255,255,255,0.08)':'rgba(48,43,45,0.05)'} 0, ${dark?'rgba(255,255,255,0.08)':'rgba(48,43,45,0.05)'} 2px, transparent 2px, transparent 12px)` }} />
  }
  return <div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ backgroundImage: `radial-gradient(${dark?'rgba(255,255,255,0.03)':'rgba(48,43,45,0.025)'} 1px, transparent 1px)`, backgroundSize: '18px 18px' }} />
}

export default function Booth() {
  const reduce = useReducedMotion()
  const [phase, setPhase] = useState('setup') // setup | capture | review | edit | print
  const [layoutId, setLayoutId] = useState('strip4')
  const [countdownSec, setCountdownSec] = useState(3)
  const [soundOn, setSoundOn] = useState(true)
  const [filterId, setFilterId] = useState('original')
  const [frameColor, setFrameColor] = useState('#FAF5EE')
  const [framePattern, setFramePattern] = useState('solid')
  const [borderThickness, setBorderThickness] = useState(2)
  const [caption, setCaption] = useState('')
  const [includeDate, setIncludeDate] = useState(true)
  const [stickers, setStickers] = useState([])
  const [selectedSticker, setSelectedSticker] = useState(null)
  const [photos, setPhotos] = useState(Array(4).fill(null))
  const [activeShot, setActiveShot] = useState(0)
  const [countdown, setCountdown] = useState(null)
  const [isCapturing, setIsCapturing] = useState(false)
  const [flash, setFlash] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [cameraReady, setCameraReady] = useState(false)
  const [facing, setFacing] = useState('user')
  const [mirror, setMirror] = useState(true)
  const [streaming, setStreaming] = useState(false)
  const [busyExport, setBusyExport] = useState(false)
  const [notice, setNotice] = useState('')
  const [printed, setPrinted] = useState(false)
  const [finalImage, setFinalImage] = useState(null)

  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const timerRef = useRef(null)
  const runIdRef = useRef(0)
  const fileInputRef = useRef(null)
  const previewRef = useRef(null)
  const dragRef = useRef(null)

  const layout = layoutById(layoutId)
  const filter = filterById(filterId)
  const stepIndex = phase==='setup'?0 : (phase==='capture'||phase==='review'?1 : phase==='edit'?2 : 3)

  useEffect(() => { setPhotos(Array(layout.shots).fill(null)); setActiveShot(0) }, [layoutId])

  function clearTimers() { if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null } }
  function stopCamera() {
    runIdRef.current++
    clearTimers()
    if (streamRef.current) { streamRef.current.getTracks().forEach(t=>t.stop()); streamRef.current = null }
    if (videoRef.current) videoRef.current.srcObject = null
    setStreaming(false); setCameraReady(false); setIsCapturing(false); setCountdown(null)
  }
  useEffect(() => () => stopCamera(), [])

  async function startCamera() {
    setCameraError('')
    try {
      if (streamRef.current) { streamRef.current.getTracks().forEach(t=>t.stop()); streamRef.current=null }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setStreaming(true); setCameraReady(true); setMirror(facing === 'user')
    } catch (e) {
      setCameraError(e?.name === 'NotAllowedError'
        ? 'Camera permission was denied. You can allow camera access in browser settings, or use photo upload instead.'
        : 'Camera is not available. You can upload photos instead.')
      setStreaming(false); setCameraReady(false)
    }
  }

  useEffect(() => {
    if (phase === 'capture' || phase === 'review') startCamera()
    else stopCamera()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, facing])

  function captureOne(index, runId) {
    const video = videoRef.current
    if (!video || runId !== runIdRef.current) return
    const canvas = document.createElement('canvas')
    // bake mirror into the captured image for selfie mode so export matches preview
    const dataUrl = drawVideoToCanvas(video, canvas, 'none', mirror)
    if (dataUrl) {
      beep(soundOn)
      setFlash(true); setTimeout(()=>setFlash(false), 160)
      setPhotos(prev => { const next = [...prev]; next[index] = dataUrl; return next })
    }
  }

  function runSequence(startIndex=0, singleIndex=null) {
    if (!streamRef.current || !videoRef.current) { setCameraError('Camera is not ready yet. You can also upload photos.'); return }
    setIsCapturing(true); setNotice('')
    const runId = ++runIdRef.current
    let i = startIndex
    const shootNext = () => {
      if (runId !== runIdRef.current) return
      const done = singleIndex !== null ? (i > singleIndex) : (i >= layout.shots)
      if (done) { setIsCapturing(false); setCountdown(null); if (singleIndex === null) setPhase('review'); return }
      setActiveShot(i)
      let c = countdownSec
      setCountdown(c)
      clearTimers()
      timerRef.current = setInterval(() => {
        if (runId !== runIdRef.current) return
        c -= 1
        if (c <= 0) {
          clearTimers(); setCountdown(null)
          captureOne(i, runId)
          if (singleIndex !== null) { setIsCapturing(false); return }
          i += 1
          setTimeout(shootNext, 700)
        } else { setCountdown(c) }
      }, 1000)
    }
    // for single retake
    if (singleIndex !== null) { i = singleIndex; shootNext(); return }
    shootNext()
  }

  function cancelCapture() { runIdRef.current++; clearTimers(); setIsCapturing(false); setCountdown(null) }

  function retakeOne(index) {
    cancelCapture()
    setActiveShot(index)
    setPhotos(prev => { const next=[...prev]; next[index]=null; return next })
    setTimeout(() => runSequence(index, index), 150)
  }

  async function onUpload(e) {
    const files = Array.from(e.target.files || []).slice(0, layout.shots)
    if (!files.length) return
    try {
      const urls = await Promise.all(files.map(fileToDataUrl))
      setPhotos(prev => {
        const next = [...prev]
        let j = 0
        for (let i=0;i<next.length && j<urls.length;i++) { if (!next[i]) { next[i]=urls[j++]; } }
        if (j < urls.length) { for (let i=0;i<next.length && j<urls.length;i++){ next[i]=urls[j++]; } }
        return next
      })
      if (phase === 'capture') setPhase('review')
    } catch { setNotice('Could not read that image file.') }
    e.target.value = ''
  }

  function canProceedFromReview() { return photos.some(Boolean) }

  async function goToPrint() {
    setBusyExport(true)
    try {
      const res = await renderStrip({ layout, photos, filterId, frameColor, framePattern, borderThickness, caption: caption.trim(), dateText: todayStr(), stickers, format: 'image/png', quality: 0.94, includeDate })
      setFinalImage(res.dataUrl)
      setPrinted(false); setPhase('print')
      setTimeout(()=>setPrinted(true), reduce ? 50 : 1600)
    } finally { setBusyExport(false) }
  }

  async function handleDownload(fmt) {
    const mime = fmt === 'jpg' ? 'image/jpeg' : 'image/png'
    const ext = fmt === 'jpg' ? 'jpg' : 'png'
    const res = await renderStrip({ layout, photos, filterId, frameColor, framePattern, borderThickness, caption: caption.trim(), dateText: todayStr(), stickers, format: mime, quality: 0.94, includeDate })
    if (res?.blob) downloadBlob(res.blob, `aelume-${layout.id}-${Date.now()}.${ext}`)
  }

  async function handleSaveLocal() {
    try {
      const res = await renderStrip({ layout, photos, filterId, frameColor, framePattern, borderThickness, caption: caption.trim(), dateText: todayStr(), stickers, format: 'image/png', quality: 0.94, includeDate })
      if (!res?.blob) return
      await saveStrip({ id: uid(), createdAt: Date.now(), layoutId: layout.id, caption: caption.trim(), dataUrl: res.dataUrl, width: res.width, height: res.height })
      setNotice('Saved to your local gallery on this device.')
    } catch { setNotice('Could not save locally. Your browser storage may be full.') }
  }

  function resetAll() {
    cancelCapture(); stopCamera();
    setPhase('setup'); setPhotos(Array(layoutById('strip4').shots).fill(null)); setLayoutId('strip4'); setActiveShot(0); setCaption(''); setStickers([]); setFinalImage(null); setNotice(''); setPrinted(false); setFilterId('original'); setFrameColor('#FAF5EE'); setFramePattern('solid'); setBorderThickness(2); setIncludeDate(true)
  }

  function addSticker(s) { setStickers(prev => [...prev, { id: uid(), text:s, x: 0.15 + Math.random()*0.7, y: 0.15 + Math.random()*0.6, size: 0.065 }]); }

  function onStickerPointerDown(e, id) {
    e.preventDefault(); e.stopPropagation()
    const box = previewRef.current?.getBoundingClientRect()
    if (!box) return
    setSelectedSticker(id)
    dragRef.current = { id, box }
    const move = (ev) => {
      const d = dragRef.current; if (!d) return
      const x = Math.min(0.98, Math.max(0.02, (ev.clientX - d.box.left) / d.box.width))
      const y = Math.min(0.98, Math.max(0.02, (ev.clientY - d.box.top) / d.box.height))
      setStickers(prev => prev.map(s => s.id===d.id ? { ...s, x, y } : s))
    }
    const up = () => { dragRef.current = null; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  function removeSelectedSticker() { if (!selectedSticker) return; setStickers(prev=>prev.filter(s=>s.id!==selectedSticker)); setSelectedSticker(null) }
  function nudgeStickerSize(delta) { if (!selectedSticker) return; setStickers(prev=>prev.map(s=>s.id===selectedSticker?{...s,size:Math.min(0.16,Math.max(0.03, s.size+delta))}:s)) }

  const filledCount = photos.filter(Boolean).length
  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex items-end justify-between gap-4 mb-4 flex-wrap">
        <div>
          <p className="text-xs tracking-[0.3em] uppercase text-inkSoft mb-2">The booth</p>
          <h1 className="font-display text-3xl sm:text-4xl text-ink">Make something lovely</h1>
        </div>
        {phase!=='setup' && <button onClick={resetAll} className="text-sm text-inkSoft hover:text-ink underline underline-offset-4">Start over</button>}
      </div>
      <Stepper step={stepIndex} />
      {notice && <div className="mb-4 p-3 rounded-xl bg-sage/30 text-ink text-sm border border-sage">{notice}</div>}

      {phase === 'setup' && (
        <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-6">
          <section className="booth-panel p-5 sm:p-7">
            <h2 className="font-display text-2xl mb-1">Choose your layout</h2>
            <p className="text-sm text-inkSoft mb-5">Each style gives your photos a different mood.</p>
            <div className="grid sm:grid-cols-2 gap-3">
              {LAYOUTS.map(l => (
                <button key={l.id} onClick={()=>setLayoutId(l.id)} className={`text-left p-4 rounded-2xl border transition-all ${layoutId===l.id?'border-ink bg-cream shadow-card':'border-ink/10 hover:border-ink/30 bg-white'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-ink">{l.name}</p>
                      <p className="text-sm text-inkSoft mt-1">{l.desc}</p>
                    </div>
                    <span className={`w-5 h-5 rounded-full border flex items-center justify-center ${layoutId===l.id?'bg-ink border-ink text-cream':'border-ink/25'}`}>{layoutId===l.id && <Check size={12}/>}</span>
                  </div>
                  <div className="mt-3 flex gap-1">
                    {Array.from({length:l.shots}).map((_,i)=>(<span key={i} className="w-5 h-6 rounded-[2px] bg-ink/10 border border-ink/10" />))}
                  </div>
                </button>
              ))}
            </div>
          </section>
          <section className="booth-panel p-5 sm:p-7">
            <h2 className="font-display text-2xl mb-1">Booth settings</h2>
            <p className="text-sm text-inkSoft mb-5">A little pause before each shot.</p>
            <div className="space-y-5">
              <div>
                <p className="text-sm font-medium mb-2">Countdown</p>
                <div className="flex gap-2">
                  {[3,5,10].map(s => (
                    <button key={s} onClick={()=>setCountdownSec(s)} className={`px-4 py-2 rounded-full text-sm border ${countdownSec===s?'bg-ink text-cream border-ink':'border-ink/15 hover:border-ink/40'}`}>{s}s</button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-sm font-medium mb-2">Shutter sound</p>
                <button onClick={()=>setSoundOn(v=>!v)} className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm border ${soundOn?'bg-sage/40 border-sage text-ink':'border-ink/15 text-inkSoft'}`}>
                  {soundOn ? <Volume2 size={16}/> : <VolumeX size={16}/>} {soundOn ? 'On' : 'Muted'}
                </button>
              </div>
              <div className="pt-4 border-t border-ink/10">
                <p className="text-sm text-inkSoft mb-4">You'll take <span className="text-ink font-medium">{layout.shots} photo{layout.shots>1?'s':''}</span> for a {layout.name.toLowerCase()}.</p>
                <button onClick={()=>setPhase('capture')} className="w-full inline-flex items-center justify-center gap-2 bg-ink text-cream px-6 py-3.5 rounded-full font-medium hover:bg-ink/90 transition-colors">
                  <Camera size={18}/> Enter the booth
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {(phase === 'capture' || phase === 'review') && (
        <div className="grid lg:grid-cols-[1.35fr_0.65fr] gap-6 items-start">
          <section className="booth-panel p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
              <div>
                <h2 className="font-display text-2xl">{phase==='capture'?'Camera':'Review your shots'}</h2>
                <p className="text-sm text-inkSoft">{phase==='capture' ? `Shot ${Math.min(activeShot+1, layout.shots)} of ${layout.shots} · ${layout.name}` : 'Retake any frame, or keep going.'}</p>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-sm text-inkSoft" htmlFor="filter-preview">Filter</label>
                <select id="filter-preview" value={filterId} onChange={e=>setFilterId(e.target.value)} className="text-sm border border-ink/15 rounded-full px-3 py-2 bg-white">
                  {FILTERS.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
            </div>

            <div className="relative bg-[#1f1c1d] rounded-2xl overflow-hidden aspect-[4/3]">
              <video ref={videoRef} playsInline muted autoPlay className="w-full h-full object-cover" style={{ filter: filter.css }} />
              {!streaming && (
                <div className="absolute inset-0 flex items-center justify-center p-6 text-center bg-[#2a2627]">
                  <div className="max-w-sm">
                    <Camera size={36} className="mx-auto mb-3 text-cream/70" />
                    <p className="text-cream/90 font-medium mb-2">Camera preview</p>
                    <p className="text-cream/65 text-sm">{cameraError || 'Starting camera… If it does not appear, check permission or upload photos.'}</p>
                  </div>
                </div>
              )}
              <AnimatePresence>
                {countdown !== null && (
                  <motion.div key={countdown} initial={{opacity:0, scale:0.7}} animate={{opacity:1, scale:1}} exit={{opacity:0, scale:1.3}} className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-28 h-28 rounded-full border-4 border-cream/90 flex items-center justify-center bg-black/20 backdrop-blur-sm">
                      <span className="font-display text-6xl text-cream">{countdown}</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              {flash && <div className="absolute inset-0 bg-white/90" aria-hidden="true" />}
              {isCapturing && <div className="absolute top-3 left-3 bg-black/45 text-cream text-xs px-3 py-1.5 rounded-full backdrop-blur">Capturing…</div>}
            </div>

            {cameraError && <p className="mt-3 text-sm text-[#8a3f4a] bg-[#f8ecee] border border-[#efcfd5] rounded-xl p-3">{cameraError}</p>}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {phase==='capture' && !isCapturing && (
                <button onClick={()=>runSequence(photos.findIndex(p=>!p) === -1 ? 0 : photos.findIndex(p=>!p))} className="inline-flex items-center gap-2 bg-ink text-cream px-5 py-3 rounded-full font-medium hover:bg-ink/90">
                  <Camera size={18}/> {filledCount>0 && filledCount < layout.shots ? 'Capture remaining' : 'Start capture'}
                </button>
              )}
              {phase==='capture' && isCapturing && (
                <button onClick={cancelCapture} className="inline-flex items-center gap-2 bg-white border border-ink/15 px-5 py-3 rounded-full font-medium hover:bg-ink/5">
                  <X size={18}/> Cancel
                </button>
              )}
              {phase==='review' && (
                <button onClick={()=>setPhase('edit')} disabled={!canProceedFromReview()} className="inline-flex items-center gap-2 bg-ink text-cream px-5 py-3 rounded-full font-medium hover:bg-ink/90 disabled:opacity-40">
                  Continue to studio <Check size={18}/>
                </button>
              )}
              <label className="inline-flex items-center gap-2 bg-white border border-ink/15 px-5 py-3 rounded-full font-medium hover:bg-ink/5 cursor-pointer">
                <Upload size={18}/> Upload photos
                <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={onUpload} />
              </label>
              <button onClick={()=>setFacing(f=>f==='user'?'environment':'user')} className="inline-flex items-center gap-2 bg-white border border-ink/15 px-4 py-3 rounded-full hover:bg-ink/5" aria-label="Switch camera">
                <SwitchCamera size={18}/><span className="hidden sm:inline">Switch</span>
              </button>
              <button onClick={()=>{ cancelCapture(); setPhotos(Array(layout.shots).fill(null)); setActiveShot(0); setPhase('capture'); }} className="inline-flex items-center gap-2 px-4 py-3 rounded-full text-inkSoft hover:text-ink hover:bg-ink/5">
                <RotateCcw size={18}/> Clear shots
              </button>
            </div>
          </section>

          <section className="booth-panel p-4 sm:p-5">
            <h3 className="font-display text-xl mb-3">Your strip</h3>
            <div className="bg-cream rounded-2xl p-4 border border-ink/10">
              <div className="mx-auto" style={{ maxWidth: layout.id==='strip3' ? 420 : 260 }}>
                <div className="bg-paper p-3 shadow-card border border-ink/10" style={{ background: frameColor }}>
                  <div className={layout.id==='strip3' ? 'grid grid-cols-3 gap-2' : layout.id==='grid4' ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1 gap-2'}>
                    {Array.from({length: layout.shots}).map((_,i)=> (
                      <button key={i} onClick={()=>{ if(!isCapturing) { setPhase('capture'); retakeOne(i); } }} className="relative aspect-[4/5] bg-[#ddd6cf] rounded-[3px] overflow-hidden group border border-ink/10" title="Click to retake this shot">
                        {photos[i] ? (
                          <img src={photos[i]} alt={`Shot ${i+1}`} className="w-full h-full object-cover" style={{ filter: filter.css }} />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-ink/35 text-xs">{i===activeShot && isCapturing ? '...' : `Shot ${i+1}`}</div>
                        )}
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                          <span className="opacity-0 group-hover:opacity-100 text-white text-xs bg-black/45 px-2 py-1 rounded-full">Retake</span>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 text-center">
                    <p className="font-display text-sm text-ink/70">{caption || 'Aelume'}</p>
                    {includeDate && <p className="text-[10px] tracking-wider text-ink/40 mt-1">{todayStr()}</p>}
                  </div>
                </div>
              </div>
            </div>
            <p className="text-xs text-inkSoft mt-3">Tip: click any frame to retake it. Your other shots stay safe.</p>
          </section>
        </div>
      )}
      {phase === 'edit' && (
        <div className="grid lg:grid-cols-[0.95fr_1.05fr] gap-6 items-start">
          <section className="booth-panel p-4 sm:p-5 lg:sticky lg:top-20">
            <h2 className="font-display text-2xl mb-3">Live preview</h2>
            <div className="bg-cream rounded-2xl p-4 border border-ink/10 flex justify-center">
              <div className="relative" style={{ width: layout.id==='strip3' ? '100%' : 280, maxWidth: '100%' }}>
                <div ref={previewRef} className="p-3 shadow-card border border-ink/10 mx-auto relative overflow-hidden" style={{ background: frameColor, maxWidth: layout.id==='strip3' ? 520 : 280, padding: `${12 * (0.75 + borderThickness*0.25)}px` }} onPointerDown={()=>setSelectedSticker(null)}>
                  <FramePattern pattern={framePattern} color={frameColor} />
                  <div className={layout.id==='strip3' ? 'grid grid-cols-3 gap-2' : layout.id==='grid4' ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1 gap-2'}>
                    {Array.from({length: layout.shots}).map((_,i)=> (
                      <div key={i} className="relative aspect-[4/5] bg-[#ddd6cf] rounded-[3px] overflow-hidden border border-ink/10">
                        {photos[i] ? <img src={photos[i]} alt={`Shot ${i+1}`} className="w-full h-full object-cover" style={{ filter: filter.css }} /> : <div className="w-full h-full" />}
                      </div>
                    ))}
                  </div>
                  <div className="relative mt-3 text-center min-h-[44px]">
                    <p className="font-display text-sm" style={{ color: isDark(frameColor)?'#F6F1EA':'#302B2D' }}>{caption || ' '}</p>
                    {includeDate && <p className="text-[10px] tracking-wider mt-1" style={{ color: isDark(frameColor)?'rgba(246,241,234,0.7)':'rgba(48,43,45,0.5)' }}>{todayStr()}</p>}
                    <p className="text-[9px] tracking-[0.25em] mt-2" style={{ color: isDark(frameColor)?'rgba(246,241,234,0.45)':'rgba(48,43,45,0.35)' }}>AELUME</p>
                  </div>
                  {stickers.map((s)=>(
                    <button key={s.id} onPointerDown={(e)=>onStickerPointerDown(e,s.id)} className={`absolute select-none cursor-grab active:cursor-grabbing ${selectedSticker===s.id?'ring-2 ring-ink/40 rounded':''}`} style={{ left:`${s.x*100}%`, top:`${s.y*100}%`, transform:'translate(-50%,-50%)', fontSize: `${s.size*(layout.id==='strip3'?420:280)}px`, lineHeight:1, background:'transparent', border:'none', padding:2 }} aria-label="Sticker">
                      {s.text}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <button onClick={()=>setPhase('review')} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-ink/15 hover:bg-ink/5 text-sm"><ChevronLeft size={16}/>Back</button>
              <button onClick={goToPrint} disabled={busyExport || !canProceedFromReview()} className="flex-1 inline-flex items-center justify-center gap-2 bg-ink text-cream px-5 py-2.5 rounded-full font-medium hover:bg-ink/90 disabled:opacity-40">
                <Printer size={18}/> {busyExport ? 'Preparing…' : 'Print my strip'}
              </button>
            </div>
          </section>

          <section className="booth-panel p-5 sm:p-6 space-y-6">
            <div>
              <h2 className="font-display text-2xl">Customization studio</h2>
              <p className="text-sm text-inkSoft">Make it feel like yours. Drag stickers on the preview.</p>
            </div>
            <div>
              <p className="text-sm font-medium mb-2">Filter</p>
              <div className="flex flex-wrap gap-2">
                {FILTERS.map(f => (
                  <button key={f.id} onClick={()=>setFilterId(f.id)} className={`px-3 py-2 rounded-full text-sm border ${filterId===f.id?'bg-ink text-cream border-ink':'border-ink/15 hover:border-ink/40'}`}>{f.name}</button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-sm font-medium mb-2">Frame color</p>
              <div className="flex flex-wrap gap-3 items-center">
                {FRAMES.map(fr => (
                  <button key={fr.id} onClick={()=>setFrameColor(fr.color)} aria-label={fr.name} title={fr.name} className={`w-9 h-9 rounded-full border-2 ${frameColor===fr.color?'border-ink scale-110':'border-ink/15'}`} style={{ background: fr.color }} />
                ))}
                <label className="w-9 h-9 rounded-full border-2 border-dashed border-ink/25 flex items-center justify-center text-ink/50 cursor-pointer" title="Custom color">
                  +
                  <input type="color" value={frameColor} onChange={e=>setFrameColor(e.target.value)} className="sr-only" aria-label="Custom frame color" />
                </label>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium mb-2">Frame pattern</p>
                <div className="flex flex-wrap gap-2">
                  {PATTERNS.map(p => (
                    <button key={p.id} onClick={()=>setFramePattern(p.id)} className={`px-3 py-2 rounded-full text-sm border ${framePattern===p.id?'bg-ink text-cream border-ink':'border-ink/15 hover:border-ink/40'}`}>{p.name}</button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-sm font-medium mb-2">Border thickness</p>
                <input type="range" min="1" max="4" value={borderThickness} onChange={e=>setBorderThickness(Number(e.target.value))} className="w-full accent-[#302B2D]" aria-label="Border thickness" />
                <div className="flex justify-between text-xs text-inkSoft"><span>Slim</span><span>Bold</span></div>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between gap-3 mb-2">
                <p className="text-sm font-medium">Caption</p>
                <label className="text-sm text-inkSoft inline-flex items-center gap-2"><input type="checkbox" checked={includeDate} onChange={e=>setIncludeDate(e.target.checked)} /> Show date</label>
              </div>
              <input value={caption} onChange={e=>setCaption(e.target.value.slice(0,40))} maxLength={40} placeholder="Write a little note…" className="w-full px-4 py-3 rounded-xl border border-ink/15 bg-white focus:outline-none focus:ring-2 focus:ring-pink" />
              <p className="text-xs text-inkSoft mt-1">{caption.length}/40</p>
            </div>
            <div>
              <div className="flex items-center justify-between gap-3 mb-2">
                <p className="text-sm font-medium">Stickers</p>
                <div className="flex items-center gap-2">
                  {selectedSticker && <>
                    <button onClick={()=>nudgeStickerSize(-0.01)} className="text-xs px-2 py-1 border border-ink/15 rounded-full">Smaller</button>
                    <button onClick={()=>nudgeStickerSize(0.01)} className="text-xs px-2 py-1 border border-ink/15 rounded-full">Bigger</button>
                    <button onClick={removeSelectedSticker} className="text-xs px-2 py-1 border border-ink/15 rounded-full">Remove</button>
                  </>}
                  {stickers.length>0 && <button onClick={()=>{setStickers([]); setSelectedSticker(null)}} className="text-xs text-inkSoft hover:text-ink underline">Clear all</button>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {STICKERS.map(s => (
                  <button key={s} onClick={()=>addSticker(s)} className="w-10 h-10 rounded-xl border border-ink/10 bg-white hover:bg-pink/20 text-lg" aria-label={`Add sticker ${s}`}>{s}</button>
                ))}
              </div>
              <p className="text-xs text-inkSoft mt-2">Tap to add. Drag on the preview to place. Select a sticker to resize or remove.</p>
            </div>
            <div className="pt-2 border-t border-ink/10 flex flex-wrap gap-2">
              <button onClick={()=>{ setFilterId('original'); setFrameColor('#FAF5EE'); setFramePattern('solid'); setBorderThickness(2); setCaption(''); setStickers([]); setIncludeDate(true); setSelectedSticker(null); }} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-ink/15 hover:bg-ink/5 text-sm"><RotateCcw size={15}/>Reset edits</button>
              <button onClick={()=>setPhase('review')} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-ink/15 hover:bg-ink/5 text-sm"><ImagePlus size={15}/>Retake photos</button>
            </div>
          </section>
        </div>
      )}

      {phase === 'print' && (
        <div className="grid lg:grid-cols-[1fr_0.9fr] gap-6 items-start">
          <section className="booth-panel p-6 sm:p-8 flex flex-col items-center overflow-hidden">
            <h2 className="font-display text-2xl mb-1">Your photo is ready</h2>
            <p className="text-sm text-inkSoft mb-6">Fresh from the Aelume booth.</p>
            <div className="relative w-full flex justify-center py-4 min-h-[420px]">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[min(340px,90%)] z-20">
                <div className="h-6 bg-[#2f2a2c] rounded-b-xl shadow-md" />
                <div className="h-2 mx-3 bg-[#1f1b1c] rounded-b-md" />
              </div>
              <motion.div
                initial={reduce ? { opacity: 1, y: 0, filter:'blur(0px)' } : { y: -260, opacity: 0.95, filter:'blur(1px)' }}
                animate={printed ? { y: 0, opacity: 1, filter:'blur(0px)' } : (reduce ? { y:0, opacity:1, filter:'blur(0px)' } : { y: -260, opacity: 0.95, filter:'blur(1px)' })}
                transition={reduce ? { duration: 0.1 } : { duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
                className="relative mt-3"
              >
                {finalImage ? (
                  <img src={finalImage} alt="Your finished photo strip" className="max-h-[560px] w-auto rounded-sm shadow-lift border border-ink/10 bg-white" style={{ filter: printed ? 'none' : 'saturate(0.7) contrast(0.95) brightness(1.02)' }} />
                ) : (
                  <div className="w-64 h-96 bg-white border border-ink/10 rounded-sm" />
                )}
              </motion.div>
            </div>
            {!reduce && !printed && (
              <div className="flex items-center gap-3 mt-2">
                <p className="text-sm text-inkSoft animate-pulse">Printing…</p>
                <button onClick={()=>setPrinted(true)} className="text-sm underline text-inkSoft hover:text-ink">Skip animation</button>
              </div>
            )}
          </section>

          <section className="booth-panel p-6 sm:p-7">
            <h3 className="font-display text-2xl mb-2">Take it home</h3>
            <p className="text-sm text-inkSoft mb-6">Download your strip or save it privately on this device. Nothing is uploaded unless you choose to use an account later.</p>
            <div className="space-y-3">
              <button onClick={()=>handleDownload('png')} className="w-full inline-flex items-center justify-center gap-2 bg-ink text-cream px-5 py-3.5 rounded-full font-medium hover:bg-ink/90"><Download size={18}/>Download PNG</button>
              <button onClick={()=>handleDownload('jpg')} className="w-full inline-flex items-center justify-center gap-2 bg-white border border-ink/15 px-5 py-3.5 rounded-full font-medium hover:bg-ink/5"><Download size={18}/>Download JPG</button>
              <button onClick={handleSaveLocal} className="w-full inline-flex items-center justify-center gap-2 bg-sage/35 border border-sage px-5 py-3.5 rounded-full font-medium hover:bg-sage/50"><Save size={18}/>Save to local gallery</button>
            </div>
            <div className="mt-6 pt-5 border-t border-ink/10 flex flex-wrap gap-2">
              <button onClick={()=>setPhase('edit')} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-ink/15 hover:bg-ink/5 text-sm"><ChevronLeft size={16}/>Edit more</button>
              <button onClick={resetAll} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-ink/15 hover:bg-ink/5 text-sm"><Camera size={16}/>New session</button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
