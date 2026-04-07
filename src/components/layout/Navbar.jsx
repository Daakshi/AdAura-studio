import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Sparkles } from 'lucide-react'
import logo from '/logo.jpg'

export default function Navbar() {
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [currentUser, setCurrentUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('adaura_user') || '{}') } catch { return {} }
  })
  const navigate = useNavigate()
  const location = useLocation()

  // Re-read user from localStorage whenever the route changes
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('adaura_user') || '{}')
      setCurrentUser(stored)
    } catch { /* ignore */ }
  }, [location.pathname])

  const initials = [currentUser.first_name?.[0], currentUser.last_name?.[0]]
    .filter(Boolean).join('').toUpperCase() || 'U'
  const displayName = [currentUser.first_name, currentUser.last_name].filter(Boolean).join(' ') || 'User'
  const pictureUrl = currentUser.picture_url ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=a594f9&color=fff&size=128&bold=true`

  const closeMenu = () => setIsProfileOpen(false)

  return (
    <nav className="w-full fixed top-0 left-0 z-50 bg-white/10 backdrop-blur-md h-[80px] border-b border-[var(--color-border)]">
      <div className="w-full h-full flex items-center justify-between px-8">
        <motion.div
          className="flex items-center gap-5 cursor-pointer group"
          onClick={() => navigate('/projects')}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          <div className="relative">
            <motion.div
              className="w-12 h-12 rounded-full overflow-hidden border border-[var(--color-border)] bg-white shadow-[0_10px_30px_rgba(165,148,249,0.15)] transition-all duration-500 group-hover:shadow-[0_15px_40px_rgba(165,148,249,0.25)] group-hover:border-[var(--color-accent-purple)]"
              whileHover={{ scale: 1.05 }}
            >
              <img
                src="/logo.jpg"
                alt="AdAura Branding"
                className="w-full h-full object-cover scale-[1.65] transition-transform duration-700 group-hover:scale-[1.8]"
              />
            </motion.div>
          </div>

          <div className="flex flex-col justify-center">
            <span className="text-3xl font-black tracking-[-0.05em] leading-tight text-[var(--color-text-main)] transition-all duration-500 group-hover:tracking-[0.01em]">
              AdAura
            </span>
            <span className="text-[11px] font-bold tracking-[0.6em] uppercase text-[var(--color-accent-purple)] transition-all duration-500 group-hover:text-[var(--color-accent-blue)] group-hover:tracking-[0.7em]">
              Studio
            </span>
          </div>
        </motion.div>

        <div className="flex items-center gap-8">
          <div className="relative">
            <button
              onClick={() => setIsProfileOpen(prev => !prev)}
              className="relative w-12 h-12 rounded-2xl flex items-center justify-center transition-all bg-[var(--color-accent-purple)]/10 hover:bg-[var(--color-accent-purple)]/20 border border-[var(--color-border)] overflow-hidden shadow-sm"
            >
              <img src={pictureUrl} alt="avatar" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            </button>

            <AnimatePresence>
              {isProfileOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 15, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 15, scale: 0.95 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="absolute right-0 mt-4 w-64 rounded-3xl bg-white/90 backdrop-blur-2xl border border-[var(--color-border)] p-3 shadow-[0_20px_50px_rgba(165,148,249,0.15)] z-[200] flex flex-col gap-1.5"
                >
                  <div className="px-4 py-3 mb-1 border-b border-[var(--color-border)] flex flex-col">
                    <span className="text-sm font-bold text-[var(--color-text-main)] truncate">{currentUser.first_name || 'User'}</span>
                    <span className="text-[10px] text-[var(--color-text-sub)] uppercase tracking-widest font-semibold mt-0.5">Creator Account</span>
                  </div>
                  
                  <button onClick={() => { closeMenu(); navigate('/profile') }} className="w-full text-left px-4 py-3 rounded-2xl text-[13px] font-semibold text-[var(--color-text-sub)] hover:bg-[var(--color-accent-purple)]/10 hover:text-[var(--color-accent-purple)] transition flex items-center justify-between active:scale-95 group">
                    <span>Profile Info</span>
                    <div className="w-1.5 h-1.5 rounded-full bg-transparent group-hover:bg-[var(--color-accent-purple)] transition-all" />
                  </button>
                  <button onClick={() => { closeMenu(); navigate('/projects') }} className="w-full text-left px-4 py-3 rounded-2xl text-[13px] font-bold text-[var(--color-accent-purple)] bg-[var(--color-accent-purple)]/5 hover:bg-[var(--color-accent-purple)]/10 transition flex items-center gap-3">
                    <span>Dashboard</span>
                  </button>
                  <button onClick={() => { closeMenu(); document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth' }) }} className="w-full text-left px-4 py-3 rounded-2xl text-[13px] font-semibold text-[var(--color-text-sub)] hover:bg-[var(--color-accent-purple)]/10 hover:text-[var(--color-accent-purple)] transition flex items-center gap-3">
                    <span>Library</span>
                  </button>
                  
                  <div className="h-[1px] w-full bg-[var(--color-border)] my-1"></div>
                  
                  <button onClick={() => { closeMenu(); localStorage.removeItem('adaura_token'); localStorage.removeItem('adaura_user'); sessionStorage.removeItem('isLoggedIn'); navigate('/login') }} className="w-full text-left px-4 py-3 rounded-2xl text-[13px] font-bold text-red-400 hover:bg-red-50 hover:text-red-500 transition flex items-center gap-3">
                    <span>Log Out</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </nav>
  )
}
