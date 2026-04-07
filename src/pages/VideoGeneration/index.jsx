import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Clock,
  Megaphone,
  RefreshCcw,
  Anchor,
  Mic,
  Clapperboard,
  Loader2,
  Lock,
  ChevronRight,
  ArrowLeft,
  Sparkles,
} from 'lucide-react'
import WorkflowLayout from '../../components/layout/WorkflowLayout'
import { useAdaura } from '../../context/AdauraContext'
import {
  generateScripts,
  generateVeo3Prompts,
  generateVideos,
  fetchProduct,
} from '../../services/api'

const SCENE_META = [
  { key: 'hook', label: 'Hook Sequence', icon: Anchor,    themeColor: 'text-amber-600',   themeBg: 'bg-amber-50',   themeBorder: 'border-amber-100'   },
  { key: 'body', label: 'Core Narrator', icon: Mic,       themeColor: 'text-indigo-600',  themeBg: 'bg-indigo-50',  themeBorder: 'border-indigo-100'  },
  { key: 'cta',  label: 'Conversion Node', icon: Megaphone, themeColor: 'text-emerald-600', themeBg: 'bg-emerald-50', themeBorder: 'border-emerald-100' },
]

export default function VideoGeneration() {
  const navigate = useNavigate()
  const { productId, selectedScript, setSelectedScript, selectedVariation } = useAdaura()
  const [isGenerating, setIsGenerating] = useState(false)
  const [videoStatus, setVideoStatus] = useState('idle') // 'idle' | 'loading' | 'done' | 'error'
  const [errors, setErrors] = useState({})
  const [isLocked, setIsLocked] = useState(false)
  const [isRegenScript, setIsRegenScript] = useState(false)

  const LOCKED_STATUSES = ['video_generating', 'videos_generated', 'video_merged', 'exported']

  useEffect(() => {
    if (!productId) return
    fetchProduct(productId)
      .then(p => {
        if (p.status === 'videos_generated' || p.status === 'video_merged' || p.status === 'exported') setVideoStatus('done')
        else if (p.status === 'video_generating') setVideoStatus('loading')
        if (LOCKED_STATUSES.includes(p.status)) setIsLocked(true)
        
        if (!selectedScript && p.video_scripts) {
          const variation = selectedVariation || 1
          const v = p.video_scripts.find(s => s.variation === variation) || p.video_scripts[0]
          if (v) {
            setSelectedScript({
              tone: v.tone,
              hook: { label: 'Hook', text: v.hook },
              body: { label: 'Body', text: v.body },
              cta:  { label: 'CTA',  text: v.cta },
            })
          }
        }
      })
      .catch(() => {})
  }, [productId])

  const handleGenerateVideos = async () => {
    setIsGenerating(true)
    setVideoStatus('loading')
    setErrors({})
    try {
      await generateVeo3Prompts(productId)
      await generateVideos(productId)
      setVideoStatus('done')
    } catch (err) {
      setVideoStatus('error')
      setErrors({ global: err.message || 'Production failed at synchronization stage.' })
    } finally {
      setIsGenerating(false)
    }
  }

  const handleRegenerateScript = async () => {
    if (!selectedScript?.tone || isRegenScript) return
    setIsRegenScript(true)
    try {
      await generateScripts(productId, selectedScript.tone)
      const p = await fetchProduct(productId)
      if (p.video_scripts?.length) {
         const v = p.video_scripts[p.video_scripts.length - 1]
         setSelectedScript({
            tone: v.tone,
            hook: { label: 'Hook', text: v.hook },
            body: { label: 'Body', text: v.body },
            cta:  { label: 'CTA',  text: v.cta },
         })
      }
    } catch (e) {
      setErrors({ global: 'Failed to refresh narrative data.' })
    } finally {
      setIsRegenScript(false)
    }
  }

  const scripts = selectedScript || {}
  const sceneData = SCENE_META.map(m => ({ ...m, text: scripts[m.key]?.text || 'No narrative assigned.' }))

  return (
    <WorkflowLayout
      currentStep={5}
      stepName="Storyboard"
      title={<>Sequence Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-indigo-500 italic pr-2">Narrative</span></>}
      subtitle="Visualizing the temporal flow of your cinematic production across three logical nodes."
      onStepClick={navigate}
    >
      <div className="max-w-6xl mx-auto relative pb-32">
        
        {/* ── TIMELINE TRACK ── */}
        <div className="relative space-y-12 mb-20 px-4">
           {/* Vertical Line */}
           <div className="absolute left-[3.4rem] top-10 bottom-10 w-1 bg-slate-50 rounded-full hidden md:block" />

           {sceneData.map((scene, idx) => {
              const Icon = scene.icon
              return (
                <motion.div 
                  key={scene.key}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.15 }}
                  className="flex flex-col md:flex-row items-start gap-10 relative z-10"
                >
                  <div className={`w-12 h-12 md:w-24 md:h-24 rounded-[1.5rem] md:rounded-[3rem] ${scene.themeBg} border-4 md:border-[10px] border-white shadow-xl flex items-center justify-center shrink-0`}>
                     <Icon className={scene.themeColor} size={idx === 1 ? 28 : 24} />
                  </div>

                  <div className="flex-1 bento-card w-full">
                     <div className="flex items-center justify-between mb-6">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Sequence Tier 0{idx + 1}</span>
                        <h3 className={`text-[11px] font-black uppercase tracking-widest ${scene.themeColor}`}>{scene.label}</h3>
                     </div>
                     <p className="text-[#1e1b4b] text-base md:text-lg font-extrabold italic leading-relaxed opacity-100">
                        "{scene.text}"
                     </p>
                     
                     <div className="mt-8 flex items-center gap-6 opacity-40">
                        <div className="flex items-center gap-2">
                           <Clock size={12} strokeWidth={3} />
                           <span className="text-[9px] font-black uppercase tracking-widest text-[#1e1b4b]">~6.0s Duration</span>
                        </div>
                        <div className="flex items-center gap-2">
                           <Clapperboard size={12} strokeWidth={3} />
                           <span className="text-[9px] font-black uppercase tracking-widest text-[#1e1b4b]">Veo 3:2 Native</span>
                        </div>
                     </div>
                  </div>
                </motion.div>
              )
           })}
        </div>

        {/* ── PRODUCTION UNIT ── */}
        <div className="bento-card mb-12">
            <div className="flex flex-col md:flex-row items-center justify-between gap-10">
               <div className="flex items-center gap-8">
                  <div className="w-16 h-16 rounded-[2rem] bg-slate-50 flex items-center justify-center shadow-inner">
                     {videoStatus === 'loading' ? (
                       <Loader2 size={28} className="text-[#1e1b4b] animate-spin" strokeWidth={3} />
                     ) : (
                       <Sparkles size={28} className="text-[#1e1b4b]" strokeWidth={2.5} />
                     )}
                  </div>
                  <div>
                    <h3 className="text-2xl font-black italic tracking-tighter text-[#1e1b4b]">Production Master</h3>
                    <p className="text-slate-500 text-[11px] font-extrabold uppercase tracking-[0.2em] mt-1 opacity-100">Final Temporal Synchronization Stage</p>
                  </div>
               </div>
               
               {isLocked ? (
                 <button onClick={() => navigate('/preview')} className="btn-expert text-base px-12 py-5">
                   Enter Final Gallery
                   <ChevronRight size={22} strokeWidth={3} />
                 </button>
               ) : (
                 <button 
                   onClick={handleGenerateVideos}
                   disabled={videoStatus === 'loading'}
                   className="btn-expert text-xl px-16 py-6"
                 >
                   {videoStatus === 'loading' ? 'Rendering Universe...' : 'Finalize Production'}
                   {videoStatus !== 'loading' && <ChevronRight size={24} strokeWidth={3.5} />}
                 </button>
               )}
            </div>
        </div>

        {errors.global && (
           <div className="mt-8 p-8 rounded-[2.5rem] bg-red-50 border-2 border-red-100 flex items-center gap-6 max-w-4xl mx-auto">
             <AlertCircle size={24} className="text-red-500" strokeWidth={3} />
             <p className="text-red-600 text-xs font-black uppercase tracking-widest leading-loose">{errors.global}</p>
           </div>
        )}

        {/* ── Studio Navigation ── */}
        <div className="mt-40 pt-20 border-t border-slate-200/60 flex justify-between items-center">
           {!isLocked && (
              <button 
                onClick={handleRegenerateScript}
                disabled={isRegenScript}
                className="text-slate-400 hover:text-[#1e1b4b] transition-all font-black text-[12px] tracking-[0.3em] uppercase flex items-center gap-4 group"
              >
                <RefreshCcw size={18} className={`${isRegenScript ? 'animate-spin' : 'group-hover:rotate-180'} transition-transform duration-700`} strokeWidth={3} />
                Refresh Logic Metrics
              </button>
           )}
           
           <div className="flex items-center gap-12">
              <button 
                onClick={() => navigate('/script')} 
                className="text-slate-400 hover:text-[#1e1b4b] transition-all font-black text-[12px] tracking-[0.4em] uppercase flex items-center gap-6 group"
              >
                <div className="w-10 h-10 rounded-full border border-slate-100 flex items-center justify-center group-hover:border-indigo-200 group-hover:bg-indigo-50">
                   <ArrowLeft size={16} strokeWidth={3} />
                </div>
                Back to Logic
              </button>
              
              <button
                onClick={() => navigate('/preview')}
                disabled={videoStatus !== 'done'}
                className={`flex items-center gap-6 font-black tracking-[0.3em] text-[12px] uppercase transition-all ${videoStatus === 'done' ? 'text-[#1e1b4b] hover:gap-8' : 'text-slate-200 cursor-not-allowed'}`}
              >
                CONTINUE
                <ChevronRight size={18} strokeWidth={3.5} />
              </button>
           </div>
        </div>
      </div>
    </WorkflowLayout>
  )
}
