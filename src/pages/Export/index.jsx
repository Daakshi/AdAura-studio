import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle2, Download, LayoutDashboard, Film, Loader2, ArrowLeft, Share2, Sparkles, AlertCircle } from 'lucide-react'
import WorkflowLayout from '../../components/layout/WorkflowLayout'
import { useAdaura } from '../../context/AdauraContext'
import { mergeVideos, markExported, fetchProduct } from '../../services/api'

export default function Export() {
  const navigate = useNavigate()
  const { productId, productData: ctxProductData } = useAdaura()

  const [mergeState, setMergeState] = useState('merging')
  const [mergedUrl, setMergedUrl] = useState(null)
  const [mergeError, setMergeError] = useState('')
  const [downloading, setDownloading] = useState(false)
  const [exported, setExported] = useState(false)
  const [productName, setProductName] = useState(ctxProductData?.name || '')
  const [productPlatform, setProductPlatform] = useState(ctxProductData?.platform || '')

  useEffect(() => {
    if (!productId) { setMergeState('error'); setMergeError('No production selected.'); return }
    
    fetchProduct(productId).then(p => {
      if (p.product_type) setProductName(p.product_type)
      else if (p.name) setProductName(p.name)
      if (p.platform) setProductPlatform(p.platform.toLowerCase())
    }).catch(() => {})

    mergeVideos(productId)
      .then(data => {
        setMergedUrl(data.video_url)
        setMergeState('ready')
      })
      .catch(err => {
        setMergeError(err.message || 'Failed to synthesize master asset.')
        setMergeState('error')
      })
  }, [productId])

  const handleDownload = async () => {
    if (!mergedUrl) return
    setDownloading(true)
    const a = document.createElement('a')
    a.href = mergedUrl
    a.download = `adaura-master-${productId.slice(-4)}.mp4`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    if (productId) {
      try { await markExported(productId) } catch (e) {}
    }
    setDownloading(false)
    setExported(true)
  }

  return (
    <WorkflowLayout
      currentStep={7}
      stepName="Fulfillment"
      title={<>Deliver Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-indigo-500 italic pr-2">Masterpiece</span></>}
      subtitle="Final synthesis complete. Your cinematic narrative is now rendered for global distribution."
      onStepClick={navigate}
    >
      <div className="relative pb-32 max-w-7xl mx-auto">

        <div className="flex flex-col lg:flex-row items-center justify-center gap-16 lg:gap-24">

          {/* ── LEFT: PRODUCTION SPECS ── */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            className="w-full lg:w-[320px] order-2 lg:order-1"
          >
            <div className="bento-card space-y-12">
              <div>
                <div className="flex items-center gap-4 mb-6">
                   <div className="w-8 h-8 rounded-lg bg-[#1e1b4b] flex items-center justify-center text-white">
                      <Share2 size={16} strokeWidth={2.5} />
                   </div>
                   <h3 className="text-[#1e1b4b] text-[10px] font-black uppercase tracking-[0.3em]">Master Metadata</h3>
                </div>
                
                <div className="space-y-6">
                  {[
                    ['Model',    productName || 'Aura v3'],
                    ['Codec',    'H.264 High'],
                    ['Aspect',   '9 : 16'],
                    ['Source',   'VEO 3.2'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between items-center border-b border-slate-50 pb-4">
                      <span className="text-slate-400 text-[10px] font-black uppercase tracking-widest">{k}</span>
                      <span className="text-[#1e1b4b] text-[11px] font-black uppercase truncate max-w-[120px]">{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-slate-300 text-[9px] font-black uppercase tracking-widest mb-4">Target Channel</h4>
                <div className="flex flex-wrap gap-3">
                   <span className="px-5 py-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 text-[9px] font-black uppercase tracking-[0.2em] shadow-sm">
                      {productPlatform || 'Global Social'}
                   </span>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-50">
                <button
                  onClick={() => navigate('/projects')}
                  className="w-full flex items-center justify-center gap-4 py-5 rounded-2xl bg-slate-50 text-slate-400 hover:text-[#1e1b4b] hover:bg-white hover:shadow-lg transition-all text-[10px] font-black uppercase tracking-[0.3em] border border-transparent hover:border-slate-100"
                >
                  <LayoutDashboard size={18} strokeWidth={3} />
                  Dashboard
                </button>
              </div>
            </div>
          </motion.div>

          {/* ── CENTER: THE MASTER PLAYER ── */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative lg:col-span-6 flex flex-col items-center gap-12 order-1 lg:order-2"
          >
            <div className="relative max-w-[420px] w-full">
              {/* Dynamic Aura Glow */}
              <div className="absolute -inset-20 bg-indigo-500/5 blur-[120px] rounded-full pointer-events-none" />

              <div className="aspect-[9/16] relative rounded-[4rem] border-[12px] border-white bg-slate-50 shadow-[0_80px_160px_-40px_rgba(30,27,75,0.25)] overflow-hidden">
                <AnimatePresence mode="wait">
                  {mergeState === 'merging' && (
                    <motion.div key="merging" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      className="absolute inset-0 flex flex-col items-center justify-center gap-10 bg-white/40 backdrop-blur-3xl"
                    >
                      <div className="w-24 h-24 rounded-[3rem] bg-white shadow-2xl flex items-center justify-center">
                         <Loader2 className="w-8 h-8 text-[#1e1b4b] animate-spin" strokeWidth={3} />
                      </div>
                      <span className="text-[#1e1b4b] text-[10px] font-black uppercase tracking-[0.6em] animate-pulse">Encoding Master</span>
                    </motion.div>
                  )}

                  {mergeState === 'error' && (
                    <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                      className="absolute inset-0 flex flex-col items-center justify-center p-12 text-center"
                    >
                      <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mb-8">
                         <AlertCircle size={32} className="text-red-400" strokeWidth={2.5} />
                      </div>
                      <p className="text-red-500 text-[10px] font-black uppercase tracking-[0.2em]">{mergeError}</p>
                    </motion.div>
                  )}

                  {mergeState === 'ready' && mergedUrl && (
                    <motion.video
                      key="video"
                      initial={{ filter: 'blur(30px)', opacity: 0 }}
                      animate={{ filter: 'blur(0px)', opacity: 1 }}
                      transition={{ duration: 1.8, ease: [0.16, 1, 0.3, 1] }}
                      src={mergedUrl}
                      className="w-full h-full object-cover"
                      controls
                      autoPlay
                      muted
                      loop
                      playsInline
                    />
                  )}
                </AnimatePresence>

                {/* Performance Badge */}
                <AnimatePresence>
                  {mergeState === 'ready' && (
                    <motion.div 
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="absolute top-8 left-8 z-50 flex items-center gap-3 px-5 py-2.5 rounded-full bg-[#1e1b4b]/80 backdrop-blur-2xl border border-white/20"
                    >
                      <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_10px_#34d399]" />
                      <span className="text-white text-[9px] font-black uppercase tracking-[0.3em]">Master Validated</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              
              {/* Device Physics Info */}
              <div className="absolute -bottom-10 left-0 right-0 flex justify-center opacity-20">
                 <span className="text-[#1e1b4b] text-[9px] font-black tracking-[0.5em] uppercase">VEO Cinematic Engine • Render Tier 01</span>
              </div>
            </div>
          </motion.div>

          {/* ── RIGHT: FINAL ACTIONS ── */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            className="w-full lg:w-[320px] flex flex-col items-start gap-10 order-3"
          >
            <div className="bento-card w-full space-y-10">
              <div className="flex items-center gap-4 mb-2">
                 <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-500">
                    <CheckCircle2 size={24} strokeWidth={2.5} />
                 </div>
                 <div>
                    <h3 className="text-[#1e1b4b] text-base font-black italic tracking-tighter uppercase leading-none">Deployment</h3>
                    <p className="text-slate-500 text-[10px] font-extrabold uppercase tracking-widest mt-1 opacity-90">Ready for Transfer</p>
                 </div>
              </div>

              <div className="flex flex-col gap-6">
                <AnimatePresence mode="wait">
                  {exported ? (
                    <motion.div
                      key="success"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="p-8 rounded-[2rem] bg-emerald-50 border-2 border-emerald-100 flex flex-col items-center gap-4 text-center shadow-inner"
                    >
                      <Sparkles className="text-emerald-500" size={32} strokeWidth={2.5} />
                      <span className="text-emerald-700 text-xs font-black uppercase tracking-[0.2em] leading-tight">Master Asset Downloaded</span>
                    </motion.div>
                  ) : (
                    <motion.button
                      key="download"
                      onClick={handleDownload}
                      disabled={mergeState !== 'ready' || downloading}
                      className="btn-expert w-full py-6 text-xl shadow-indigo-900/10"
                    >
                      {downloading ? (
                        <Loader2 size={24} className="animate-spin" strokeWidth={3} />
                      ) : (
                        <Download size={24} strokeWidth={3} />
                      )}
                      {downloading ? 'Transmitting...' : 'Deliver Asset'}
                    </motion.button>
                  )}
                </AnimatePresence>

                <p className="text-slate-400 text-[10px] font-bold text-center leading-relaxed italic opacity-60 px-4">
                  "Production excellence achieved. Your campaign is now calibrated for high-growth engagement."
                </p>
              </div>
            </div>
          </motion.div>

        </div>

        {/* ── Studio Navigation ── */}
        <div className="mt-40 pt-20 border-t border-slate-200/60 flex justify-start items-center">
          <button 
            onClick={() => navigate('/preview')} 
            className="text-slate-400 hover:text-[#1e1b4b] transition-all font-black text-[12px] tracking-[0.4em] uppercase flex items-center gap-6 group"
          >
            <div className="w-10 h-10 rounded-full border border-slate-100 flex items-center justify-center group-hover:border-indigo-200 group-hover:bg-indigo-50">
               <ArrowLeft size={16} strokeWidth={3} />
            </div>
            Back to Preview
          </button>
        </div>
      </div>
    </WorkflowLayout>
  )
}
