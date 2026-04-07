import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { RefreshCw, ChevronRight, AlertCircle, Loader2, CheckCircle2, X, Clapperboard, Timer, ArrowLeft, Info } from 'lucide-react'
import { useAdaura } from '../../context/AdauraContext'
import WorkflowLayout from '../../components/layout/WorkflowLayout'
import { regenerateClip, resetRegeneration, getVideoStatus, getVideos, fetchProduct } from '../../services/api'

export default function Preview() {
  const navigate = useNavigate()
  const { productId, selectedScript, setSelectedScript, selectedVariation, videoClips, setVideoClips } = useAdaura()

  const [clips, setClips] = useState({ hook: null, body: null, cta: null })
  const [clipStatus, setClipStatus] = useState({ hook: 'loading', body: 'loading', cta: 'loading' })
  const [regenState, setRegenState] = useState({ hook: 'idle', body: 'idle', cta: 'idle' }) 
  const [regenErrors, setRegenErrors] = useState({ hook: '', body: '', cta: '' })
  const [confirmRegen, setConfirmRegen] = useState(null) 
  const [showLimitAlert, setShowLimitAlert] = useState(false)
  const [limitAlertMsg, setLimitAlertMsg] = useState('')
  const [limitAlertKey, setLimitAlertKey] = useState(null)
  const pollRef = useRef(null)
  const initPollRef = useRef(null)
  const videoRefs = useRef({ hook: null, body: null, cta: null })

  const handleVideoPlay = (playingKey) => {
    Object.entries(videoRefs.current).forEach(([key, el]) => {
      if (key !== playingKey && el && !el.paused) el.pause()
    })
  }

  const script = selectedScript || {}
  const parts = [
    { key: 'hook', label: 'Hook Segment',  duration: script.hook?.duration || '5.0s', text: script.hook?.text || '—' },
    { key: 'body', label: 'Core Content',  duration: script.body?.duration || '7.0s', text: script.body?.text || '—' },
    { key: 'cta',  label: 'Conversion CTA', duration: script.cta?.duration  || '6.0s', text: script.cta?.text  || '—' },
  ]

  useEffect(() => () => {
    clearInterval(pollRef.current)
    clearInterval(initPollRef.current)
  }, [])

  useEffect(() => {
    if (!productId) return

    const ensureScript = async () => {
      if (!selectedScript) {
        try {
          const p = await fetchProduct(productId)
          const scripts = p.video_scripts || []
          const variation = selectedVariation || 1
          const v = scripts.find(s => s.variation === variation) || scripts[0]
          if (v) {
            setSelectedScript({
              title: `Variation ${v.variation}`,
              tone: v.tone,
              hook: { label: 'Hook', duration: '5 sec', text: v.hook },
              body: { label: 'Body', duration: '7 sec', text: v.body },
              cta:  { label: 'CTA',  duration: '6 sec', text: v.cta  },
            })
          }
        } catch (e) {}
      }
    }
    ensureScript()

    const syncRegenLimits = async () => {
      try {
        const p = await fetchProduct(productId)
        const usedRaw = p.used_regeneration || {}
        const usedClips = Array.isArray(usedRaw) ? usedRaw : (usedRaw.clips || [])
        if (usedClips.length) {
          setRegenState(prev => {
            const next = { ...prev }
            usedClips.forEach(k => { if (k in next) next[k] = 'limit' })
            return next
          })
        }
      } catch (e) {}
    }
    syncRegenLimits()

    if (videoClips?.hook && videoClips?.body && videoClips?.cta) {
      setClips(videoClips)
      setClipStatus({ hook: 'ready', body: 'ready', cta: 'ready' })
      return
    }

    const loadSavedClips = async () => {
      try {
        const data = await getVideos(productId)
        const saved = data.clips || {}
        const allSaved = saved.hook && !saved.hook.startsWith('__') && saved.body && !saved.body.startsWith('__') && saved.cta  && !saved.cta.startsWith('__')

        if (allSaved) {
          setClips({ hook: saved.hook, body: saved.body, cta: saved.cta })
          setVideoClips({ hook: saved.hook, body: saved.body, cta: saved.cta })
          setClipStatus({ hook: 'ready', body: 'ready', cta: 'ready' })
          return
        }

        const partialStatus = { hook: 'loading', body: 'loading', cta: 'loading' }
        const partialClips = { hook: null, body: null, cta: null }
        let anyPartial = false
        for (const k of ['hook', 'body', 'cta']) {
          const v = saved[k]
          if (v && !v.startsWith('__')) {
            partialStatus[k] = 'ready'
            partialClips[k] = v
            anyPartial = true
          } else if (v?.startsWith('__error__')) {
            partialStatus[k] = 'error'
            anyPartial = true
          } else if (v?.startsWith('__rai__')) {
            partialStatus[k] = 'rai_filtered'
            anyPartial = true
          }
        }
        if (anyPartial) {
          setClips(partialClips)
          setClipStatus(partialStatus)
        }
      } catch (e) {}
      startInitialPoll()
    }
    loadSavedClips()
  }, [productId])

  const startInitialPoll = () => {
    let count = 0
    clearInterval(initPollRef.current)
    initPollRef.current = setInterval(async () => {
      count++
      if (count > 100) {
        clearInterval(initPollRef.current)
        setClipStatus(prev => {
          const next = { ...prev }
          for (const k of ['hook', 'body', 'cta']) if (next[k] === 'loading') next[k] = 'error'
          return next
        })
        return
      }
      try {
        const statusData = await getVideoStatus(productId)
        const sc = statusData.clips || {}
        setClipStatus(prev => {
          const next = { ...prev }
          for (const k of ['hook', 'body', 'cta']) {
            if (prev[k] === 'loading') {
              if (sc[k]?.status === 'ready') next[k] = 'ready'
              else if (sc[k]?.status === 'error') next[k] = 'error'
              else if (sc[k]?.status === 'rai_filtered') next[k] = 'rai_filtered'
            }
          }
          return next
        })
        setClips(prev => {
          const next = { ...prev }
          for (const k of ['hook', 'body', 'cta']) if (!next[k] && sc[k]?.status === 'ready' && sc[k]?.video_url) next[k] = sc[k].video_url
          return next
        })
        if (statusData.overall === 'complete') {
          clearInterval(initPollRef.current)
          const finalUrls = { hook: sc.hook?.video_url || null, body: sc.body?.video_url || null, cta:  sc.cta?.video_url  || null }
          setClips(finalUrls)
          setVideoClips(finalUrls)
          setClipStatus({
            hook: sc.hook?.status === 'ready' ? 'ready' : (sc.hook?.status === 'rai_filtered' ? 'rai_filtered' : (sc.hook?.status === 'error' ? 'error' : 'ready')),
            body: sc.body?.status === 'ready' ? 'ready' : (sc.body?.status === 'rai_filtered' ? 'rai_filtered' : (sc.body?.status === 'error' ? 'error' : 'ready')),
            cta:  sc.cta?.status  === 'ready' ? 'ready' : (sc.cta?.status  === 'rai_filtered' ? 'rai_filtered' : (sc.cta?.status  === 'error' ? 'error' : 'ready')),
          })
        }
      } catch (e) {}
    }, 3000)
  }

  const startRegenPoll = (sceneKey) => {
    clearInterval(pollRef.current)
    let count = 0
    pollRef.current = setInterval(async () => {
      count++
      if (count > 100) { clearInterval(pollRef.current); setRegenState(p => ({ ...p, [sceneKey]: 'error' })); return }
      try {
        const statusData = await getVideoStatus(productId)
        const clipData = statusData.clips?.[sceneKey]
        if (clipData?.status === 'ready' && clipData?.video_url) {
          clearInterval(pollRef.current)
          setClips(prev => ({ ...prev, [sceneKey]: clipData.video_url }))
          setVideoClips(prev => ({ ...prev, [sceneKey]: clipData.video_url }))
          setClipStatus(prev => ({ ...prev, [sceneKey]: 'ready' }))
          setRegenState(p => ({ ...p, [sceneKey]: 'done' }))
        } else if (clipData?.status === 'error' || clipData?.status === 'rai_filtered') {
          clearInterval(pollRef.current)
          setRegenState(p => ({ ...p, [sceneKey]: 'error' }))
          setRegenErrors(p => ({ ...p, [sceneKey]: clipData.status === 'rai_filtered' ? 'Content filtered by safety policy.' : 'Clip generation failed.' }))
        }
      } catch (e) {}
    }, 3000)
  }

  const handleRegenConfirm = async () => {
    const sceneKey = confirmRegen
    setConfirmRegen(null)
    setRegenState(p => ({ ...p, [sceneKey]: 'loading' }))
    setRegenErrors(p => ({ ...p, [sceneKey]: '' }))
    try {
      await regenerateClip(productId, sceneKey)
      startRegenPoll(sceneKey)
    } catch (err) {
      if (err.message?.startsWith('LIMIT_REACHED:')) {
        setRegenState(p => ({ ...p, [sceneKey]: 'limit' }))
        setLimitAlertMsg(err.message.slice('LIMIT_REACHED:'.length))
        setLimitAlertKey(sceneKey)
        setShowLimitAlert(true)
      } else {
        setRegenState(p => ({ ...p, [sceneKey]: 'error' }))
        setRegenErrors(p => ({ ...p, [sceneKey]: err.message || 'Regeneration failed.' }))
      }
    }
  }

  const handleResetLimit = async (sceneKey) => {
    try {
      await resetRegeneration(productId, sceneKey)
      setRegenState(p => ({ ...p, [sceneKey]: 'idle' }))
      setShowLimitAlert(false)
      setLimitAlertKey(null)
    } catch (e) {}
  }

  const openRegen = (key) => {
    // Never open dialog while a regen is in progress
    if (regenState[key] === 'loading') return
    const clipHasNoVideo = clipStatus[key] === 'rai_filtered' || clipStatus[key] === 'error'
    if (clipHasNoVideo) {
      setConfirmRegen(key)
      return
    }
    if (regenState[key] === 'limit' || regenState[key] === 'done') {
      setLimitAlertMsg('This clip has already been regenerated once.')
      setLimitAlertKey(key)
      setShowLimitAlert(true)
      return
    }
    setConfirmRegen(key)
  }

  return (
    <WorkflowLayout
      currentStep={6}
      stepName="Preview"
      title={<>Cinematic <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-indigo-500 italic pr-2">Review</span></>}
      subtitle="Examine the studio-master render of your production tiers. Fine-tune for final global export."
      onStepClick={navigate}
    >
      <div className="relative pb-32 max-w-7xl mx-auto">

        {/* ── Limit Notification ── */}
        <AnimatePresence>
          {showLimitAlert && (
            <motion.div
              initial={{ opacity: 0, y: -20, x: '-50%' }}
              animate={{ opacity: 1, y: 0, x: '-50%' }}
              exit={{ opacity: 0, y: -20, x: '-50%' }}
              className="fixed top-[92px] left-1/2 -translate-x-1/2 z-[300] px-8 py-5 rounded-2xl bg-amber-50 border-2 border-amber-200 flex items-center gap-6 shadow-2xl min-w-[420px] max-w-[560px]"
            >
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-lg shrink-0">
                <AlertCircle className="text-amber-500" size={20} strokeWidth={3} />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[#1e1b4b] text-xs font-black uppercase tracking-widest block leading-none mb-1">Regeneration Limit</span>
                <span className="text-amber-700 text-sm font-semibold block leading-snug">{limitAlertMsg}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {limitAlertKey && (
                  <button
                    onClick={() => handleResetLimit(limitAlertKey)}
                    className="px-5 py-2.5 rounded-xl bg-[#1e1b4b] text-white text-xs font-black uppercase tracking-[0.15em] shadow-lg hover:scale-105 transition-transform"
                  >
                    Reset
                  </button>
                )}
                <button
                  onClick={() => setShowLimitAlert(false)}
                  className="w-8 h-8 rounded-lg bg-white/60 flex items-center justify-center hover:bg-white transition-colors"
                >
                  <X size={14} strokeWidth={3} className="text-slate-500" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── CINEMA GALLERY ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 lg:gap-16">
            {parts.map((part, idx) => {
              const clipUrl = clips[part.key]
              const cStatus = clipStatus[part.key]
              const rState = regenState[part.key]
              const rError = regenErrors[part.key]
              const isClipLoading = cStatus === 'loading' || rState === 'loading'
              const isDone = rState === 'done'
              const isLimit = rState === 'limit'
              const isClipError = cStatus === 'error' || cStatus === 'rai_filtered'
              
              return (
                <motion.div 
                  key={part.key} 
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="group relative flex flex-col gap-8"
                >
                  <div className="flex items-center justify-between px-6">
                    <div className="flex items-center gap-3">
                       <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.3em]">Tier 0{idx + 1}</span>
                       <h3 className="text-[#1e1b4b] text-[11px] font-black uppercase tracking-widest leading-none">{part.label}</h3>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-100 text-slate-400 text-[9px] font-black">
                       <Timer size={12} strokeWidth={3} />
                       {part.duration}
                    </div>
                  </div>

                  <div className="relative aspect-[9/16] rounded-[3.5rem] border-[10px] border-white bg-slate-50 shadow-[0_40px_100px_-20px_rgba(30,27,75,0.15)] overflow-hidden">
                    
                    {/* Floating Regen Trigger */}
                    {(() => {
                      const isRegenLoading = rState === 'loading'
                      const blocked = !isClipError && (isLimit || isDone)
                      return (
                        <button
                          onClick={() => openRegen(part.key)}
                          disabled={blocked || isRegenLoading}
                          className={['absolute top-6 right-6 z-[60] w-12 h-12 rounded-full flex items-center justify-center backdrop-blur-3xl shadow-2xl transition-all duration-700',
                            isRegenLoading
                              ? 'bg-white/40 text-[#1e1b4b] border border-white cursor-not-allowed opacity-60'
                              : blocked
                                ? 'bg-slate-100 text-slate-200 cursor-not-allowed border border-white'
                                : 'bg-white/40 text-[#1e1b4b] border border-white hover:rotate-180 hover:bg-white hover:scale-110'
                          ].join(' ')}
                        >
                          {isRegenLoading
                            ? <Loader2 size={20} strokeWidth={2.5} className="animate-spin" />
                            : <RefreshCw size={20} strokeWidth={2.5} />}
                        </button>
                      )
                    })()}

                    <AnimatePresence mode="wait">
                      {isClipLoading ? (
                        <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                          className="absolute inset-0 z-[100] bg-white/40 backdrop-blur-3xl flex flex-col items-center justify-center p-12 text-center"
                        >
                          <div className="w-16 h-1 bg-slate-100 relative overflow-hidden rounded-full mb-8">
                             <motion.div 
                                className="absolute top-0 left-0 h-full bg-[#1e1b4b]"
                                animate={{ left: ['-100%', '100%'] }}
                                transition={{ duration: 2.5, repeat: Infinity }}
                             />
                          </div>
                          <span className="text-[#1e1b4b] text-[8px] font-black tracking-[0.5em] uppercase opacity-40 animate-pulse mt-4">
                            {rState === 'loading' ? 'Synthesizing' : 'Rendering'}
                          </span>
                        </motion.div>
                      ) : isClipError ? (
                        <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                          className="absolute inset-0 flex flex-col items-center justify-center p-12 text-center"
                        >
                          <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mb-6">
                             <AlertCircle size={28} className="text-red-400" strokeWidth={2.5} />
                          </div>
                          <h4 className="text-red-500 text-[10px] font-black uppercase tracking-widest leading-none mb-3">Policy Conflict</h4>
                          <p className="text-slate-400 text-[9px] font-bold leading-relaxed uppercase opacity-60">
                            {cStatus === 'rai_filtered' ? 'Visual data restricted by safety matrix' : 'Node synchronization failed'}
                          </p>
                        </motion.div>
                      ) : clipUrl ? (
                        <motion.video
                          key={`video-${part.key}-${isDone ? 'regen' : 'orig'}`}
                          ref={(el) => { videoRefs.current[part.key] = el }}
                          initial={{ opacity: 0, scale: 1.05 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
                          src={clipUrl}
                          className="w-full h-full object-cover"
                          controls
                          loop
                          preload="metadata"
                          playsInline
                          onPlay={() => handleVideoPlay(part.key)}
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center opacity-10">
                           <Clapperboard size={64} strokeWidth={1} />
                        </div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Script Meta Card */}
                  <div className="bento-card py-8 flex flex-col items-center gap-4 hover:shadow-xl transition-all">
                     <Info size={16} className="text-indigo-300" strokeWidth={3} />
                     <p className="text-[#1e1b4b] text-[11px] font-black italic tracking-tight leading-relaxed text-center px-6 opacity-60">
                        "{part.text}"
                     </p>
                  </div>

                  {rError && (
                    <div className="flex items-start gap-3 px-5 py-4 rounded-2xl bg-red-50 border border-red-100">
                      <AlertCircle size={14} className="text-red-400 mt-0.5 shrink-0" strokeWidth={3} />
                      <p className="text-red-500 text-[11px] font-bold leading-relaxed">{rError}</p>
                    </div>
                  )}
                </motion.div>
              )
            })}
          </div>

        {/* ── Studio Navigation ── */}
        <div className="mt-40 pt-20 border-t border-slate-200/60 flex justify-between items-center px-4">
           <button 
             onClick={() => navigate('/video-gen')} 
             className="text-slate-400 hover:text-[#1e1b4b] transition-all font-black text-[12px] tracking-[0.4em] uppercase flex items-center gap-6 group"
           >
             <div className="w-10 h-10 rounded-full border border-slate-100 flex items-center justify-center group-hover:border-indigo-200 group-hover:bg-indigo-50">
               <ArrowLeft size={16} strokeWidth={3} />
             </div>
             Rewind Storyboard
           </button>
           
           <button
             onClick={() => navigate('/export')}
             className="btn-expert text-lg px-16 py-6"
           >
             Finalize Production
             <ChevronRight size={24} strokeWidth={3.5} />
           </button>
        </div>
      </div>

      {/* ── CONFIRMATION SYNCHRONIZER ── */}
      <AnimatePresence>
        {confirmRegen && (
          <div className="fixed inset-0 z-[500] flex items-center justify-center bg-[#1e1b4b]/30 backdrop-blur-3xl p-8">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white border-2 border-indigo-50 rounded-[3.5rem] p-16 max-w-md w-full shadow-[0_80px_160px_-40px_rgba(30,27,75,0.4)] text-center"
            >
              <div className="w-20 h-20 rounded-[2.5rem] bg-indigo-50 flex items-center justify-center mx-auto mb-12 shadow-inner">
                <RefreshCw size={40} className="text-indigo-500" strokeWidth={3} />
              </div>
              <h3 className="text-[#1e1b4b] text-3xl font-black italic tracking-tighter mb-8 leading-tight uppercase">Reinstate Tier Synthesis?</h3>
              <p className="text-slate-400 text-sm font-bold uppercase tracking-widest leading-loose mb-12">This action consumes your master regeneration credit for this specific sequence.</p>
              
              <div className="flex flex-col gap-6">
                <button 
                  onClick={handleRegenConfirm} 
                  className="btn-expert w-full text-xl py-6"
                >
                  Confirm Fusion
                </button>
                <button 
                  onClick={() => setConfirmRegen(null)} 
                  className="text-slate-400 hover:text-[#1e1b4b] transition-all text-xs font-black uppercase tracking-[0.3em]"
                >
                  Decline Tier
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </WorkflowLayout>
  )
}
