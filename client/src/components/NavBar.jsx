import { NavLink, Link } from 'react-router-dom'
import { Camera, Images, User } from 'lucide-react'

const linkBase = "px-3 py-2 rounded-full text-sm transition-colors"
export default function NavBar() {
  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-cream/85 border-b border-ink/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-baseline gap-2 group" aria-label="Aelume home">
          <span className="font-display text-2xl tracking-wide text-ink">Aelume</span>
          <span className="hidden sm:inline text-[10px] tracking-[0.25em] uppercase text-inkSoft">photo booth</span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
          <NavLink to="/booth" className={({isActive})=>`${linkBase} ${isActive?'bg-ink text-cream':'text-ink hover:bg-ink/5'}`}>
            <span className="inline-flex items-center gap-2"><Camera size={16}/><span>Booth</span></span>
          </NavLink>
          <NavLink to="/gallery" className={({isActive})=>`${linkBase} ${isActive?'bg-ink text-cream':'text-ink hover:bg-ink/5'}`}>
            <span className="inline-flex items-center gap-2"><Images size={16}/><span className="hidden sm:inline">Gallery</span></span>
          </NavLink>
          <NavLink to="/account" className={({isActive})=>`${linkBase} ${isActive?'bg-ink text-cream':'text-ink hover:bg-ink/5'}`}>
            <span className="inline-flex items-center gap-2"><User size={16}/><span className="hidden sm:inline">Account</span></span>
          </NavLink>
        </nav>
      </div>
    </header>
  )
}
