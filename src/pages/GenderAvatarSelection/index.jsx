import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Users, User2, User, Sparkles, ChevronRight, Check, Plus, Lock, ArrowLeft, Wand2 } from 'lucide-react'

import WorkflowLayout from '../../components/layout/WorkflowLayout'
import ShimmerCard from '../../components/common/ShimmerCard'
import { useAdaura } from '../../context/AdauraContext'
import { fetchAvatars, saveAvatarToProduct, fetchProduct, generateCustomAvatar } from '../../services/api'

const C = {
  bg: '#f8faff',
  surface: 'rgba(255, 255, 255, 0.7)',
  purple: '#a594f9',
  blue: '#73c2fb',
  pink: '#ff9aa2',
  textMain: '#1e1b4b',
  textSub: '#64748b',
  border: 'rgba(165,148,249,0.15)',
};

const GENDER_OPTIONS = [
  { value: 'male', label: 'Masculine', icon: User, desc: 'Professional male AI avatars' },
  { value: 'female', label: 'Feminine', icon: User2, desc: 'Professional female AI avatars' },
]

export default function GenderAvatarSelection() {
  const navigate = useNavigate()
  const { productId, setSelectedAvatar, resetContext } = useAdaura()

  const [selectedGender, setSelectedGender] = useState('female')
  const [selectedAvatar, setSelectedAvatarState] = useState(null)
  const [avatars, setAvatars] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [showCustomInput, setShowCustomInput] = useState(false)
  const [customPrompt, setCustomPrompt] = useState('')
  const [isGeneratingCustom, setIsGeneratingCustom] = useState(false)
  const [customError, setCustomError] = useState('')
  const [savedAvatarImageUrl, setSavedAvatarImageUrl] = useState(null)
  const [isLocked, setIsLocked] = useState(false)

  const LOCKED_STATUSES = ['video_generating', 'videos_generated', 'video_merged', 'exported']

  // 1. Initial Handshake & Project State Restore
  useEffect(() => {
    const activeId = productId || sessionStorage.getItem('adaura_product_id');
    
    if (!activeId) {
      console.warn('[GenderAvatarSelection] No Product ID provided.')
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    fetchProduct(activeId)
      .then((product) => {
        if (product.avatar_gender) setSelectedGender(product.avatar_gender)
        if (product.avatar_source_url) setSavedAvatarImageUrl(product.avatar_source_url)
        if (LOCKED_STATUSES.includes(product.status)) setIsLocked(true)
      })
      .catch((err) => console.warn('[GenderAvatarSelection] Project restore failed:', err))
      .finally(() => setIsLoading(false))
  }, [productId])

  // 2. Load avatars when gender is confirmed or changed
  useEffect(() => {
    const activeId = productId || sessionStorage.getItem('adaura_product_id');
    if (activeId) loadAvatars(selectedGender)
  }, [selectedGender, productId])

  // 3. Auto-Select previously saved avatar if found in current list
  useEffect(() => {
    if (!savedAvatarImageUrl || avatars.length === 0) return
    const match = avatars.find((a) => a.imageUrl === savedAvatarImageUrl)
    if (match) {
      setSelectedAvatarState(match)
      setSelectedAvatar({ ...match, gender: selectedGender })
    }
  }, [avatars, savedAvatarImageUrl, selectedGender, setSelectedAvatar])

  const loadAvatars = async (gender) => {
    setIsLoading(true)
    setAvatars([])
    setCustomError('')
    try {
      const data = await fetchAvatars(gender)
      setAvatars(data.avatars || [])
    } catch (err) {
      console.error('[GenderAvatarSelection] loadAvatars failed:', err)
      setSaveError('Unable to load avatars. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleAvatarSelect = (avatar) => {
    if (isLocked) return
    if (selectedAvatar?.id === avatar.id) {
       setSelectedAvatarState(null)
       setShowCustomInput(false)
    } else {
       setSelectedAvatarState(avatar)
       setShowCustomInput(false)
       setSaveError('')
    }
  }

  const handleContinue = async () => {
    if (!selectedAvatar || isSaving || isLocked) return
    setIsSaving(true)
    setSaveError('')
    try {
      await saveAvatarToProduct(productId, {
        gender:   selectedGender,
        imageUrl: selectedAvatar.imageUrl,
      })
      setSelectedAvatar({ ...selectedAvatar, gender: selectedGender })
      navigate('/compose')
    } catch (err) {
      setSaveError(err.message || 'Failed to sync selection. Try again.')
      setIsSaving(false)
    }
  }

  return (
    <WorkflowLayout
      currentStep={2}
      stepName="Talent"
      title={<>Select Cinematic <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-indigo-500 italic pr-4">Presenter</span></>}
      subtitle="Choose an AI persona that embodies your brand's unique narrative and cinematic tone."
      onStepClick={navigate}
    >
      <div className="relative pb-32">

        {/* ── PERSPECTIVE SELECTION ── */}
        <motion.div
           initial={{ opacity: 0, y: 20 }}
           animate={{ opacity: 1, y: 0 }}
           className="mb-24"
        >
          <div className="flex flex-col md:flex-row gap-10 max-w-4xl mx-auto">
            {GENDER_OPTIONS.map((option) => {
              const Icon = option.icon
              const isSelected = selectedGender === option.value
              
              return (
                <button
                  key={option.value}
                  onClick={() => !isLocked && setSelectedGender(option.value)}
                  disabled={isLocked}
                  className={`p-12 rounded-[3.5rem] border-2 text-left flex items-center gap-10 transition-all duration-500 flex-1 ${
                    isSelected 
                    ? 'border-[#1e1b4b] bg-white shadow-[0_30px_60px_-12px_rgba(30,27,75,0.2)] scale-105 z-10' 
                    : 'border-slate-200 bg-slate-50/50 hover:bg-white hover:border-indigo-100 hover:scale-[1.02] shadow-sm'
                  }`}
                >
                  <div className={`w-20 h-20 rounded-[2rem] flex items-center justify-center transition-all ${isSelected ? 'bg-[#1e1b4b] text-white shadow-xl rotate-6' : 'bg-white text-slate-400'}`}>
                    <Icon size={40} strokeWidth={2.5} />
                  </div>
                  <div>
                    <h3 className={`text-3xl font-black italic tracking-tighter ${isSelected ? 'text-[#1e1b4b]' : 'text-slate-500'}`}>{option.label}</h3>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 opacity-80 mt-2">Executive Casting</p>
                  </div>
                </button>
              )
            })}
          </div>
        </motion.div>

        {/* ── TALENT GALLERY ── */}
        <div className={isLocked ? 'pointer-events-none opacity-60' : ''}>
          <div className="flex items-center gap-6 mb-16 px-4">
             <div className="w-14 h-14 rounded-2xl bg-[#1e1b4b] flex items-center justify-center text-white shadow-xl">
               <Users size={26} strokeWidth={2.5} />
             </div>
             <div>
               <h3 className="text-sm font-black uppercase tracking-[0.2em] text-[#1e1b4b]">Studio Presentation Tier</h3>
               <p className="text-xs text-slate-500 font-extrabold tracking-tight mt-1 uppercase opacity-90">Verified Cinematic characters</p>
             </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-10">
            <AnimatePresence mode="popLayout">
              {isLoading ? (
                [1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <div key={`skel-${i}`} className="aspect-[3/4] rounded-[3rem] bg-slate-50 border-2 border-slate-100 animate-pulse overflow-hidden">
                    <div className="w-full h-full bg-gradient-to-t from-slate-200/50 to-transparent" />
                  </div>
                ))
              ) : (
                <>
                  {avatars.map((avatar, idx) => (
                    <AvatarCard
                      key={avatar.id}
                      avatar={avatar}
                      idx={idx}
                      selected={selectedAvatar?.id === avatar.id}
                      onSelect={() => handleAvatarSelect(avatar)}
                    />
                  ))}

                  {/* Custom Casting Slot */}
                  {!isLocked && (
                     <motion.div
                       initial={{ opacity: 0, scale: 0.9 }}
                       animate={{ opacity: 1, scale: 1 }}
                       onClick={() => setShowCustomInput(!showCustomInput)}
                       className={`aspect-[3/4] rounded-[3rem] border-4 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all duration-500 gap-8 ${showCustomInput ? 'border-indigo-400 bg-white shadow-2xl scale-105' : 'border-slate-100 bg-slate-50 hover:border-slate-300'}`}
                     >
                       <div className="w-20 h-20 rounded-[2.5rem] bg-white border border-slate-100 flex items-center justify-center shadow-md">
                         <Plus size={40} strokeWidth={2.5} className="text-indigo-400" />
                       </div>
                       <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 text-center px-10">Generate Bespoke Intelligence</span>
                     </motion.div>
                  )}
                </>
              )}
            </AnimatePresence>
          </div>

          {/* Character Synthesis Studio */}
          <AnimatePresence>
            {showCustomInput && (
              <motion.div
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 50 }}
                className="mt-24 w-full max-w-5xl mx-auto bento-card p-16 border-indigo-100 shadow-[0_40px_100px_-20px_rgba(30,27,75,0.1)]"
              >
                <div className="flex items-center gap-10 mb-12">
                   <div className="w-16 h-16 rounded-3xl bg-indigo-50 flex items-center justify-center text-indigo-600 shadow-sm ring-8 ring-indigo-50/50">
                     <Wand2 size={32} strokeWidth={2.5} />
                   </div>
                   <div>
                     <h3 className="text-3xl font-black italic tracking-tighter text-[#1e1b4b]">Talent Synthesis Studio</h3>
                     <p className="text-xs text-slate-500 font-extrabold uppercase tracking-[0.15em] mt-1 opacity-90">Architect a unique cinematic persona</p>
                   </div>
                </div>

                <textarea
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="A sophisticated Nordic architect in a glass-walled studio, minimal attire, soft morning light, hyper-realistic textures..."
                  className="editorial-input h-48 text-xl leading-relaxed mb-12 placeholder:text-slate-200"
                />

                <div className="flex flex-col items-center gap-8">
                   {customError && <p className="text-red-500 text-xs font-black uppercase tracking-widest">{customError}</p>}
                   <button
                      disabled={!customPrompt.trim() || isGeneratingCustom}
                      onClick={async () => {
                        setIsGeneratingCustom(true)
                        setCustomError('')
                        try {
                          const result = await generateCustomAvatar(customPrompt, selectedGender, productId)
                          const newAvatar = { id: result.avatarId, imageUrl: result.imageUrl, isCustom: true }
                          setAvatars(prev => [newAvatar, ...prev])
                          setSelectedAvatarState(newAvatar)
                          setSelectedAvatar({ ...newAvatar, gender: selectedGender })
                          setShowCustomInput(false)
                        } catch (err) {
                          setCustomError('Synthesis interrupted. Refine the prompt logic.')
                        } finally { setIsGeneratingCustom(false) }
                      }}
                      className="btn-expert text-2xl px-20 py-8"
                   >
                     {isGeneratingCustom ? 'Synchronizing Neurals...' : 'Initialize Presenter'}
                     <Sparkles size={32} />
                   </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── Studio Lifecycle Navigation ── */}
        <div className="mt-40 flex flex-col md:flex-row justify-between items-center gap-12 pt-24 border-t border-slate-200/60">
           <button 
             onClick={() => navigate('/product-details')}
             className="text-slate-400 hover:text-[#1e1b4b] transition-all font-black text-[14px] tracking-[0.5em] uppercase flex items-center gap-6 group"
           >
             <div className="w-12 h-12 rounded-full border border-slate-100 flex items-center justify-center group-hover:border-indigo-200 group-hover:bg-indigo-50 transition-all">
                <ArrowLeft size={20} strokeWidth={3} />
             </div>
             Rewind Context
           </button>

           <div className="flex flex-col items-end gap-6">
             {saveError && <p className="text-red-500 text-xs font-black uppercase tracking-widest">{saveError}</p>}
             {isLocked ? (
                <div className="flex items-center gap-6 px-12 py-8 rounded-[3rem] bg-slate-50 border-2 border-slate-200 text-slate-400 italic font-black text-lg tracking-tight shadow-inner">
                   <Lock size={24} strokeWidth={3} /> Talent Preservation Active
                </div>
             ) : (
                <button
                  disabled={!selectedAvatar || isLoading || isSaving}
                  onClick={handleContinue}
                  className="btn-expert text-2xl px-20 py-8"
                >
                  {isSaving ? 'Syncing...' : 'Lock Potential'}
                  <ChevronRight size={32} strokeWidth={3} />
                </button>
             )}
           </div>
        </div>

      </div>
    </WorkflowLayout>
  )
}

function AvatarCard({ avatar, idx, selected, onSelect }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: idx * 0.04, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      onClick={onSelect}
      className={`relative aspect-[3/4] rounded-[3rem] overflow-hidden cursor-pointer transition-all duration-700 border-4 group ${selected ? 'border-[#1e1b4b] shadow-[0_30px_60px_-15px_rgba(30,27,75,0.3)] ring-8 ring-indigo-50/50 z-20 scale-105' : 'border-white bg-slate-50 hover:border-slate-100 hover:scale-[1.02] z-10'}`}
    >
      <img 
        src={avatar.imageUrl} 
        alt="AI Talent" 
        className={`absolute inset-0 w-full h-full object-cover transition-all duration-[1.5s] ${selected ? 'scale-110 saturate-[1.1]' : 'group-hover:scale-105 grayscale-[0.2] group-hover:grayscale-0'}`} 
      />
      <div className={`absolute inset-0 bg-gradient-to-t from-[#1e1b4b]/60 via-transparent to-transparent opacity-0 transition-opacity duration-500 ${selected ? 'opacity-100' : 'group-hover:opacity-40'}`} />
      
      {/* Designer Indicator */}
      <div className={`absolute top-6 right-6 w-12 h-12 rounded-full backdrop-blur-xl border-2 border-white/50 flex items-center justify-center transition-all duration-500 ${selected ? 'bg-[#1e1b4b] text-white scale-100 rotate-0 shadow-2xl' : 'bg-white/20 text-white scale-0 -rotate-90 group-hover:scale-75 group-hover:opacity-100'}`}>
         <Check size={24} strokeWidth={3.5} />
      </div>

      <div className={`absolute inset-x-0 bottom-0 p-8 transition-all duration-500 ${selected ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'}`}>
         <div className="flex flex-col gap-1">
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/60">Tier One</span>
            <span className="text-xl font-black italic text-white tracking-widest uppercase">Verified Talent</span>
         </div>
      </div>
    </motion.div>
  )
}
