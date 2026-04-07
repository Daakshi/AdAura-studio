import { motion } from 'framer-motion'
import { User, Mail, Shield, Phone, Camera, ChevronLeft, LogOut, Clock } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import PremiumLoader from '../../components/common/PremiumLoader'

export default function Profile() {
  const navigate = useNavigate()
  const [user, setUser]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)

  useEffect(() => {
    const token = localStorage.getItem('adaura_token')
    if (!token) {
      navigate('/login')
      return
    }

    fetch('http://localhost:8000/auth/profile', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          throw new Error(data.detail || 'Failed to load profile')
        }
        return res.json()
      })
      .then((data) => {
        setUser(data)
        setLoading(false)
      })
      .catch((err) => {
        setError(err.message)
        setLoading(false)
      })
  }, [navigate])

  const handleSignOut = () => {
    localStorage.removeItem('adaura_token')
    localStorage.removeItem('adaura_user')
    sessionStorage.removeItem('isLoggedIn')
    navigate('/login')
  }

  const displayName = user
    ? `${user.first_name} ${user.last_name}`.trim()
    : ''

  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : ''

  const avatarUrl = user?.picture_url
    || (displayName
        ? `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=8b5cf6&color=fff&size=512`
        : '')

  if (loading) {
    return <PremiumLoader message="Fetching your profile..." />
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)] flex flex-col items-center justify-center gap-8 p-8 text-center">
        <div className="w-20 h-20 rounded-3xl bg-rose-50 flex items-center justify-center text-rose-500 shadow-lg shadow-rose-100/50">
          <Shield size={40} />
        </div>
        <div className="space-y-2">
          <h2 className="text-3xl font-black text-[var(--color-text-main)]">Access Error</h2>
          <p className="text-[var(--color-text-sub)] font-medium max-w-sm mx-auto">{error}</p>
        </div>
        <button
          onClick={() => navigate('/login')}
          className="btn-primary"
        >
          Sign in again
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text-main)] pt-32 pb-20 px-8 font-['Outfit'] relative overflow-hidden">
      {/* Soft Ambient Background Elements */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <motion.div 
          className="absolute top-[-10%] right-[-10%] w-[50vw] h-[50vw] rounded-full mix-blend-multiply opacity-20" 
          style={{ background: 'radial-gradient(circle, var(--color-accent-purple) 0%, transparent 70%)', filter: 'blur(100px)' }}
          animate={{ scale: [1, 1.1, 1], rotate: [0, 10, 0] }}
          transition={{ duration: 15, repeat: Infinity }}
        />
        <motion.div 
          className="absolute bottom-[-10%] left-[-10%] w-[40vw] h-[40vw] rounded-full mix-blend-multiply opacity-20" 
          style={{ background: 'radial-gradient(circle, var(--color-accent-blue) 0%, transparent 70%)', filter: 'blur(120px)' }}
          animate={{ scale: [1.1, 1, 1.1], rotate: [0, -10, 0] }}
          transition={{ duration: 12, repeat: Infinity, delay: 2 }}
        />
      </div>

      <div className="max-w-5xl mx-auto relative z-10">
        {/* Simplified Aesthetic Back Button */}
        <button 
          onClick={() => navigate(-1)}
          className="group flex items-center gap-3 text-[var(--color-text-sub)] hover:text-[var(--color-accent-purple)] transition-all mb-12 bg-white/40 backdrop-blur-md px-5 py-2.5 rounded-2xl border border-[var(--color-border)] shadow-sm active:scale-95"
        >
          <ChevronLeft size={20} className="group-hover:-translate-x-1.5 transition-transform duration-300" />
          <span className="text-[15px] font-semibold">Back to Studio</span>
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Column: Profile Snapshot */}
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-4 space-y-8"
          >
            <div className="glass-card p-12 text-center relative overflow-hidden group">
              {/* Profile Image with high-end ring effect */}
              <div className="relative inline-block mb-8">
                <div className="w-36 h-36 rounded-full overflow-hidden border-4 border-white p-1 bg-gradient-to-tr from-[var(--color-accent-purple)] to-[var(--color-accent-blue)] shadow-[0_15px_35px_rgba(165,148,249,0.3)] relative z-10">
                  <img 
                    src={avatarUrl}
                    alt="Profile"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-full bg-gray-50" 
                  />
                  <div className="absolute inset-0 bg-[var(--color-text-main)]/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-300 cursor-pointer">
                    <Camera size={28} className="text-white" />
                  </div>
                </div>
                {/* Decorative floating dots */}
                <div className="absolute -top-2 -right-2 w-6 h-6 bg-[var(--color-accent-pink)] rounded-full border-4 border-white shadow-sm z-20" />
                <div className="absolute -bottom-1 -left-1 w-4 h-4 bg-[var(--color-accent-yellow)] rounded-full border-2 border-white shadow-sm z-20" />
              </div>

              <h2 className="text-3xl font-black tracking-tight text-[var(--color-text-main)] mb-1">{displayName}</h2>
              <p className="text-[var(--color-text-sub)] font-medium text-sm tracking-wide mb-8">{user.email}</p>
              
              <div className="flex items-center justify-center gap-3 py-3.5 px-5 rounded-2xl bg-[var(--color-accent-blue)]/10 border border-[var(--color-accent-blue)]/20 shadow-inner">
                <Shield size={16} className="text-[var(--color-accent-blue)]" />
                <span className="text-[13px] font-bold text-[var(--color-accent-blue)] uppercase tracking-wider">Verified Account</span>
              </div>
            </div>

            <div className="glass-card p-8 group">
              <h3 className="text-[11px] font-black uppercase tracking-[0.3em] text-[var(--color-accent-purple)] mb-6 opacity-80">Statistics</h3>
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-purple-400">
                    <Clock size={20} />
                  </div>
                  <span className="text-[14px] font-semibold text-[var(--color-text-sub)]">Member Since</span>
                </div>
                <span className="text-[15px] font-bold text-[var(--color-text-main)]">{memberSince}</span>
              </div>
            </div>
          </motion.div>

          {/* Right Column: Profile Detailed Settings */}
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
            className="lg:col-span-8 space-y-8"
          >
            <div className="glass-card p-12">
              <section>
                <div className="flex items-center justify-between mb-10">
                  <h3 className="text-2xl font-black flex items-center gap-4 text-[var(--color-text-main)]">
                    <div className="w-10 h-10 rounded-2xl bg-[var(--color-accent-purple)]/10 flex items-center justify-center text-[var(--color-accent-purple)]">
                      <User size={24} />
                    </div>
                    Profile Details
                  </h3>
                  <button className="text-[var(--color-accent-purple)] font-bold text-[14px] hover:underline underline-offset-4">Edit Info</button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-10 mb-12">
                  <div className="space-y-3 group">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-[var(--color-text-sub)] ml-1 group-focus-within:text-[var(--color-accent-purple)] transition-colors">First Name</label>
                    <div className="text-[16px] text-[var(--color-text-main)] px-5 py-4 rounded-[1.2rem] bg-gray-50/50 border border-[var(--color-border)] font-bold shadow-sm transition-all hover:bg-white hover:border-[var(--color-accent-purple)]/30 group-focus-within:border-[var(--color-accent-purple)]/50">
                      {user.first_name}
                    </div>
                  </div>
                  <div className="space-y-3 group">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-[var(--color-text-sub)] ml-1 group-focus-within:text-[var(--color-accent-purple)] transition-colors">Last Name</label>
                    <div className="text-[16px] text-[var(--color-text-main)] px-5 py-4 rounded-[1.2rem] bg-gray-50/50 border border-[var(--color-border)] font-bold shadow-sm transition-all hover:bg-white hover:border-[var(--color-accent-purple)]/30">
                      {user.last_name}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-10">
                  <div className="space-y-3 group">
                    <label className="text-[11px] font-black uppercase tracking-[0.2em] text-[var(--color-text-sub)] ml-1">Email Address</label>
                    <div className="text-[16px] text-[var(--color-text-main)] px-5 py-4 rounded-[1.2rem] bg-gray-50/50 border border-[var(--color-border)] font-bold shadow-sm flex items-center gap-3">
                      <Mail size={18} className="text-[var(--color-accent-purple)]/40" />
                      {user.email}
                    </div>
                  </div>
                  {user.contact && (
                    <div className="space-y-3 group">
                      <label className="text-[11px] font-black uppercase tracking-[0.2em] text-[var(--color-text-sub)] ml-1">Contact Phone</label>
                      <div className="text-[16px] text-[var(--color-text-main)] px-5 py-4 rounded-[1.2rem] bg-gray-50/50 border border-[var(--color-border)] font-bold shadow-sm flex items-center gap-3">
                        <Phone size={18} className="text-[var(--color-accent-purple)]/40" />
                        {user.contact}
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Decorative Line */}
              <div className="h-px w-full bg-gradient-to-r from-transparent via-[var(--color-border)] to-transparent my-16 opacity-50" />

              <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <p className="text-[13px] text-[var(--color-text-sub)] font-medium max-w-sm text-center md:text-left">
                  Sign out to secure your session. All your creative progress is automatically saved to the studio.
                </p>
                <button 
                  onClick={handleSignOut}
                  className="group px-8 py-4 rounded-2xl bg-white text-rose-500 font-black text-[14px] flex items-center gap-4 hover:bg-rose-50 border border-rose-100 shadow-lg shadow-rose-100/50 transition-all duration-300 active:scale-95"
                >
                  <LogOut size={20} className="group-hover:-translate-x-1.5 transition-transform duration-300" />
                  Sign Out of AdAura
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
