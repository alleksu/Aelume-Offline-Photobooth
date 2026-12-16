import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Camera, Heart, Download, Sparkles } from 'lucide-react'

const STRIPS = [
  { color: '#FFFDF9', rot: -8, x: -10, y: 10, delay: 0 },
  { color: '#F6EDF1', rot: 6, x: 30, y: 40, delay: 0.4 },
  { color: '#F2F6EF', rot: -3, x: 70, y: 0, delay: 0.8 },
]

function MiniStrip({ color, rot, x, y, delay, reduce }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: reduce ? 0 : [0, -10, 0] }}
      transition={{ opacity: { duration: 0.8, delay }, y: reduce ? { duration: 0.5, delay } : { duration: 5, delay, repeat: Infinity, ease: 'easeInOut' } }}
      style={{ transform: `rotate(${rot}deg)`, left: `${x}%`, top: `${y}%`, background: color }}
      className="absolute w-28 sm:w-36 p-2 pb-6 rounded-sm shadow-lift border border-ink/10"
    >
      <div className="space-y-2">
        {[1,2,3,4].map(i => (
          <div key={i} className="aspect-[4/5] rounded-[2px]" style={{ background: `linear-gradient(${140+i*20}deg, #d9d2cb, #cfc3be ${40+i*5}%, #d8d8cf)` }} />
        ))}
      </div>
      <p className="text-center mt-2 text-[9px] tracking-[0.3em] text-ink/40 uppercase">Aelume</p>
    </motion.div>
  )
}

export default function Landing() {
  const reduce = useReducedMotion()
  return (
    <main>
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-16 grid lg:grid-cols-2 gap-10 items-center min-h-[calc(100vh-4rem)]">
        <div className="order-2 lg:order-1">
          <p className="text-xs tracking-[0.35em] uppercase text-inkSoft mb-4">A digital photo studio</p>
          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl leading-[0.95] tracking-tight text-ink">
            Little moments,
            <span className="block text-[#b07f95] italic">beautifully kept.</span>
          </h1>
          <p className="mt-6 text-lg text-inkSoft max-w-xl leading-relaxed">
            Aelume is a warm, private photo booth inspired by Korean four-cut studios. Capture, style, and take home a digital keepsake — no account needed.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link to="/booth" className="inline-flex items-center gap-2 bg-ink text-cream px-7 py-3.5 rounded-full text-base font-medium hover:bg-ink/90 transition-colors shadow-card">
              <Camera size={18} /> Enter Booth
            </Link>
            <a href="#how" className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full text-inkSoft hover:text-ink hover:bg-ink/5 transition-colors">
              How it works
            </a>
          </div>
          <div className="mt-10 flex flex-wrap gap-6 text-sm text-inkSoft">
            <span className="inline-flex items-center gap-2"><Heart size={15} className="text-[#c88da4]"/>Private by default</span>
            <span className="inline-flex items-center gap-2"><Download size={15} className="text-[#7f9a7a]"/>High-quality export</span>
            <span className="inline-flex items-center gap-2"><Sparkles size={15} className="text-[#c4a06a]"/>No account required</span>
          </div>
        </div>
        <div className="order-1 lg:order-2 relative h-[420px] sm:h-[520px]">
          <div className="absolute inset-0 bg-gradient-to-b from-pink/30 via-transparent to-sage/30 rounded-[3rem]" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative w-full max-w-md h-full">
              {STRIPS.map((s, i) => <MiniStrip key={i} {...s} reduce={reduce} />)}
              <motion.div initial={{opacity:0}} animate={{opacity:1}} transition={{delay:0.6}} className="absolute right-2 sm:right-6 bottom-8 bg-paper border border-ink/10 rounded-2xl p-4 shadow-card rotate-3 w-40 sm:w-48">
                <div className="aspect-[4/3] bg-[#e8e1da] rounded-md mb-3 overflow-hidden">
                  <div className="w-full h-full" style={{background:'linear-gradient(160deg,#d7cdc5,#cbbfb8 50%,#d9d3ca)'}} />
                </div>
                <p className="font-display text-center text-lg text-ink/80">you looked lovely</p>
                <p className="text-[10px] text-center text-ink/40 mt-1 tracking-wider">Dec 17, 2026</p>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="border-t border-ink/10 bg-paper/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <p className="text-xs tracking-[0.35em] uppercase text-inkSoft mb-3">The experience</p>
          <h2 className="font-display text-3xl sm:text-4xl text-ink mb-10">Four steps to your keepsake</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { n:'01', t:'Choose your frame', d:'Pick a classic four-cut strip, a grid, a horizontal strip, or a single Polaroid.' },
              { n:'02', t:'Strike a pose', d:'Use your camera or upload photos. A gentle countdown gives you time to get ready.' },
              { n:'03', t:'Make it yours', d:'Add filters, colors, captions, and playful stickers in the customization studio.' },
              { n:'04', t:'Take it home', d:'Watch it print out, then download or save it privately to your local gallery.' },
            ].map(s => (
              <div key={s.n} className="booth-panel p-6">
                <span className="font-display text-3xl text-pink">{s.n}</span>
                <h3 className="font-display text-xl mt-3 mb-2 text-ink">{s.t}</h3>
                <p className="text-sm text-inkSoft leading-relaxed">{s.d}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 text-center">
            <Link to="/booth" className="inline-flex items-center gap-2 bg-ink text-cream px-7 py-3.5 rounded-full font-medium hover:bg-ink/90 transition-colors">
              <Camera size={18}/> Start taking photos
            </Link>
          </div>
        </div>
      </section>
      <footer className="border-t border-ink/10 py-8 text-center text-sm text-inkSoft">
        <p className="font-display text-lg text-ink mb-1">Aelume</p>
        <p>Your photos stay on your device unless you choose to save them.</p>
      </footer>
    </main>
  )
}
