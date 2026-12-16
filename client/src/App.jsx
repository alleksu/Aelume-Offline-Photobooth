import { Routes, Route, Navigate } from 'react-router-dom'
import Landing from './pages/Landing'
import Booth from './pages/Booth'
import GalleryPage from './pages/GalleryPage'
import Account from './pages/Account'
import ShareView from './pages/ShareView'
import NavBar from './components/NavBar'

export default function App() {
  return (
    <div className="min-h-screen bg-cream text-ink font-body">
      <NavBar />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/booth" element={<Booth />} />
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="/account" element={<Account />} />
        <Route path="/share/:token" element={<ShareView />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}
