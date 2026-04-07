import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, RefreshCw, X, Lock, Users, ArrowLeft, Wand2, ChevronRight } from 'lucide-react'
import WorkflowLayout from '../../components/layout/WorkflowLayout'
import { useAdaura } from '../../context/AdauraContext'
import { generateAdImage, fetchProduct } from '../../services/api'

export default function CombinedImage() {
  const navigate = useNavigate()
  const { productId, setCompositionData, selectedAvatar, setSelectedAvatar } = useAdaura()
  const [phase, setPhase] = useState('idle') // 'idle' | 'loading' | 'done'
  const [imgSrc, setImgSrc] = useState(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [isLocked, setIsLocked] = useState(false)

  const LOCKED_STATUSES = ['video_generating', 'videos_generated', 'video_merged', 'exported']

  useEffect(() => {
    if (!productId) return
    fetchProduct(productId)
      .then((product) => {
        if (product.generated_image) {
          setImgSrc(product.generated_image)
          setCompositionData({ composedImageUrl: product.generated_image })
          setPhase('done')
        }
        if (!selectedAvatar && product.avatar_image_url) {
          setSelectedAvatar({ imageUrl: product.avatar_image_url })
        } else if (!selectedAvatar && product.avatar_image) {
          setSelectedAvatar({ imageUrl: product.avatar_image })
        }
        const usedRegen = product.used_regeneration || {}
        if (usedRegen.compose) setRegenerated(true)
        if (LOCKED_STATUSES.includes(product.status)) setIsLocked(true)
      })
      .catch((err) => console.warn('[CombinedImage] State restore failed:', err))
  }, [productId])
  
  const [regenerated, setRegenerated] = useState(false)
  const [showLimitAlert, setShowLimitAlert] = useState(false)
  const [confirmRegen, setConfirmRegen] = useState(false)

  const handleGenerate = () => {
    if (phase === 'loading') return
    if (regenerated) {
      setShowLimitAlert(true)
      setTimeout(() => setShowLimitAlert(false), 3000)
      return
    }
    if (phase === 'done') setConfirmRegen(true)
    else proceedToGeneration()
  }

  const proceedToGeneration = async () => {
    setConfirmRegen(false)
    setPhase('loading')
    setImgSrc(null)
    setErrorMsg('')
    const wasAlreadyDone = phase === 'done'
    try {
      const { composedImageUrl } = await generateAdImage(productId)
      setCompositionData({ composedImageUrl })
      setImgSrc(composedImageUrl)
      setPhase('done')
      if (wasAlreadyDone) setRegenerated(true)
    } catch (err) {
      if (err.message?.toLowerCase().includes('regeneration limit')) {
        setRegenerated(true)
        setPhase('done')
        return
      }
      setErrorMsg(err.message || 'Image generation failed.')
      setPhase('idle')
    }
  }

  return (
    <WorkflowLayout
      currentStep={3}
      stepName="Composition"
      title={<>Synthesize Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-indigo-500 italic pr-2">Aura</span></>}
      subtitle="Fusing cinematic character intelligence with your product DNA to render a studio-master visual."
      onStepClick={navigate}
    >
      <div className="max-w-6xl mx-auto relative pb-32">
        
        {/* Limit Alert */}
        <AnimatePresence>
          {showLimitAlert && (
            <motion.div 
              initial={{ opacity: 0, y: -40, x: '-50%' }}
              animate={{ opacity: 1, y: 0, x: '-50%' }}
              exit={{ opacity: 0, y: -40, x: '-50%' }}
              className="fixed top-8 left-1/2 -translate-x-1/2 z-[300] px-8 py-5 rounded-full bg-amber-50 border-2 border-amber-100 flex items-center gap-6 shadow-2xl min-w-[380px]"
            >
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-lg">
                <AlertCircle className="text-amber-500" size={20} strokeWidth={3} />
              </div>
              <div className="flex flex-col">
                <span className="text-[#1e1b4b] text-xs font-black uppercase tracking-widest">Synthesis Limit</span>
                <span className="text-amber-600/70 text-[10px] font-bold uppercase mt-1">One-time regeneration policy active</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col lg:flex-row justify-center items-start gap-16 lg:gap-24">

          {/* Config Sidebar */}
          <div className="w-full lg:w-[380px] flex flex-col gap-10">
            <div className="bento-card">
              <div className="flex items-center gap-4 mb-10">
                 <div className="w-12 h-12 rounded-2xl bg-[#1e1b4b] flex items-center justify-center text-white shadow-xl">
                    <RefreshCw size={20} strokeWidth={2.5} />
                 </div>
                 <h2 className="text-[#1e1b4b] text-sm font-black uppercase tracking-[0.2em]">Studio Pipeline</h2>
              </div>

              <div className="space-y-12">
                <div className="flex flex-col gap-5">
                  <label className="text-slate-400 text-[10px] font-black uppercase tracking-[0.3em]">Active Character</label>
                  <div className="relative group aspect-[4/5] rounded-[2.5rem] border-4 border-slate-50 bg-slate-50/50 overflow-hidden shadow-inner shrink-0">
                    {selectedAvatar?.imageUrl ? (
                      <img src={selectedAvatar.imageUrl} alt="Active Model" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center opacity-20 text-[#1e1b4b]">
                        <Users size={40} strokeWidth={1} />
                        <span className="text-[10px] font-black uppercase mt-4">Empty Slot</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-8 rounded-[1.5rem] bg-indigo-50/30 border-2 border-indigo-100/10">
                  <h3 className="text-[#1e1b4b] text-[11px] font-black uppercase mb-3 tracking-widest opacity-80">Render Config</h3>
                  <p className="text-slate-500 text-[11px] leading-relaxed font-bold italic opacity-60">
                    Aura Veo 3.2 • Cinematic Volumetric Lighting • Native 9:16 AR
                  </p>
                </div>

                <div className="flex flex-col gap-5 pt-6">
                  {isLocked ? (
                    <div className="flex items-center gap-6 p-6 rounded-[2rem] bg-slate-50 border-2 border-slate-100 text-slate-400 opacity-60 shadow-inner">
                      <Lock size={20} strokeWidth={3} />
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest leading-none">Fusion Preserved</p>
                        <p className="text-[9px] font-bold mt-1 uppercase">Rendered Stage Final</p>
                      </div>
                    </div>
                  ) : regenerated ? (
                    <div className="flex items-center gap-6 p-6 rounded-[2rem] bg-slate-50 border-2 border-slate-100 text-slate-400 opacity-60 shadow-inner italic">
                      <Lock size={20} strokeWidth={3} />
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest font-black">Limit Exhausted</p>
                        <p className="text-[9px] font-bold mt-1 uppercase">Visual finalized</p>
                      </div>
                    </div>
                  ) : phase === 'done' ? (
                    <button onClick={() => navigate('/script')} className="btn-expert w-full text-xl py-6">
                      Finalize Logic
                      <ChevronRight size={24} strokeWidth={3} />
                    </button>
                  ) : (
                    <button onClick={handleGenerate} disabled={phase === 'loading'} className="btn-expert w-full text-xl py-6">
                      {phase === 'loading' ? 'Synthesizing...' : 'Initialize Fusion'}
                      <Wand2 size={24} strokeWidth={3} />
                    </button>
                  )}
                  {errorMsg && <p className="text-red-500 text-[10px] text-center font-black uppercase tracking-widest">{errorMsg}</p>}

                  <button onClick={() => navigate('/gender')} disabled={isLocked} className="mt-6 text-slate-400 hover:text-[#1e1b4b] transition-all font-black text-[10px] tracking-[0.4em] uppercase flex items-center justify-center gap-4 disabled:opacity-20 leading-none">
                    <ArrowLeft size={16} strokeWidth={3} /> Rewind Sync
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Studio Canvas */}
          <div className="flex-1 w-full max-w-[480px]">
             <div className="relative group">
                {phase === 'done' && !isLocked && !regenerated && (
                  <motion.button initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} onClick={handleGenerate} className="absolute top-10 right-10 z-[50] w-14 h-14 rounded-full bg-[#1e1b4b] text-white flex items-center justify-center shadow-[0_20px_40px_-5px_rgba(30,27,75,0.3)] hover:scale-110 transition-transform">
                    <RefreshCw size={22} strokeWidth={3} />
                  </motion.button>
                )}
                <div className="aspect-[9/16] w-full rounded-[4rem] border-[12px] border-white bg-slate-50 relative shadow-[0_60px_120px_-30px_rgba(30,27,75,0.2)] overflow-hidden">
                  <AnimatePresence mode="wait">
                    {phase === 'idle' && (
                      <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 flex flex-col items-center justify-center p-16 text-center z-10">
                        <div className="w-24 h-24 rounded-[3.5rem] bg-white shadow-2xl flex items-center justify-center mb-12 ring-2 ring-slate-50">
                           <div className="w-8 h-8 border-[6px] border-[#1e1b4b] rounded-full animate-bounce" />
                        </div>
                        <p className="text-[#1e1b4b] text-[11px] font-black tracking-[0.5em] uppercase leading-loose opacity-20">Aura Studio Context<br/>Waiting for Stream</p>
                      </motion.div>
                    )}
                    {phase === 'loading' && (
                      <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-50 bg-white/40 backdrop-blur-3xl flex flex-col items-center justify-center">
                         <div className="w-[200px] h-2 bg-slate-100 relative overflow-hidden rounded-full mb-12 shadow-inner">
                            <motion.div className="absolute top-0 left-0 h-full bg-[#1e1b4b]" animate={{ left: ['-100%', '100%'] }} transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }} />
                         </div>
                         <span className="text-[10px] font-black text-[#1e1b4b] tracking-[0.6em] uppercase opacity-40 animate-pulse">Rendering Universe</span>
                      </motion.div>
                    )}
                    {phase === 'done' && imgSrc && (
                      <motion.div key="image" initial={{ opacity: 0, scale: 1.1 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }} className="absolute inset-0 z-20">
                        <img src={imgSrc} alt="Master Render" className="w-full h-full object-cover" />
                        <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-[#1e1b4b]/50 to-transparent" />
                        <div className="absolute bottom-16 left-12 flex flex-col gap-3">
                          <span className="text-[10px] font-black text-white/30 tracking-[0.5em] uppercase">Render Node 03</span>
                          <h4 className="text-3xl font-black italic text-white tracking-widest uppercase leading-none">Studio Master</h4>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <div className="mt-10 flex justify-between items-center px-12 opacity-30">
                   <span className="text-[#1e1b4b] text-[10px] font-black tracking-[0.3em] uppercase">Native 9:16 Vertical</span>
                   <div className="flex gap-3">
                      <div className="w-2 h-2 rounded-full bg-indigo-500" />
                      <div className="w-2 h-2 rounded-full bg-slate-300" />
                   </div>
                </div>
             </div>
          </div>
        </div>

        {/* Studio Confirmation Modal */}
        <AnimatePresence>
          {confirmRegen && (
            <div className="fixed inset-0 z-[500] flex items-center justify-center p-8 bg-[#1e1b4b]/20 backdrop-blur-2xl">
              <motion.div initial={{ scale: 0.9, opacity: 0, y: 30 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 15 }} className="w-full max-w-md bento-card p-16 shadow-2xl border-indigo-100">
                <div className="flex flex-col items-center text-center">
                  <div className="w-20 h-20 bg-amber-50 rounded-[2.5rem] flex items-center justify-center mb-12 shadow-inner">
                    <AlertCircle size={40} className="text-amber-500" strokeWidth={3} />
                  </div>
                  <h3 className="text-3xl font-black italic tracking-tighter text-[#1e1b4b] mb-8">Synchronize Again?</h3>
                  <p className="text-slate-400 text-sm font-bold uppercase tracking-widest leading-loose mb-12">One re-synthesis credit remaining for this project tier.</p>
                  <div className="flex flex-col w-full gap-6">
                    <button onClick={proceedToGeneration} className="btn-expert text-xl w-full py-6">Confirm Fusion</button>
                    <button onClick={() => setConfirmRegen(false)} className="text-slate-400 hover:text-[#1e1b4b] transition-all text-xs font-black uppercase tracking-[0.3em]">Cancel Render</button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </WorkflowLayout>
  )
}
