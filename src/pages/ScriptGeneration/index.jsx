import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { 
  Heart, 
  Briefcase, 
  Zap, 
  BookOpen, 
  TrendingUp, 
  Sparkles, 
  ChevronRight,
  Clock,
  Type,
  Camera,
  Crown,
  Layers,
  Smile,
  Share2,
  CheckCircle2,
  AlertCircle,
  Lock,
  ArrowLeft,
} from 'lucide-react'
import WorkflowLayout from '../../components/layout/WorkflowLayout'
import { useAdaura } from '../../context/AdauraContext'
import { generateScripts, fetchProduct } from '../../services/api'

/**
 * ScriptGeneration — Page 4 (Script Selection & Generation)
 */
const TONES = [
  { id: 'relatable', label: 'Emotional', icon: Heart, color: 'text-pink-500' },
  { id: 'professional', label: 'Corporate', icon: Briefcase, color: 'text-blue-500' },
  { id: 'energetic', label: 'High Energy', icon: Zap, color: 'text-amber-500' },
  { id: 'educational', label: 'Informative', icon: BookOpen, color: 'text-emerald-500' },
  { id: 'urgent', label: 'Sales Focus', icon: TrendingUp, color: 'text-purple-500' },
  { id: 'authentic', label: 'Raw UGC', icon: Camera, color: 'text-orange-500' },
  { id: 'luxury', label: 'Elegant', icon: Crown, color: 'text-amber-600' },
  { id: 'minimal', label: 'Minimal', icon: Layers, color: 'text-slate-500' },
  { id: 'funny', label: 'Humorous', icon: Smile, color: 'text-lime-500' },
  { id: 'viral', label: 'Fast-Paced', icon: Share2, color: 'text-indigo-500' },
]

export default function ScriptGeneration() {
  const navigate = useNavigate()
  const { productId, selectedScript, setSelectedScript, setSelectedVariation, selectedVariation } = useAdaura()

  const [selectedTone, setSelectedTone] = useState(selectedScript?.tone || 'relatable')
  const [isGenerating, setIsGenerating] = useState(false)
  const [variations, setVariations] = useState([])
  const [selectedVariationIndex, setSelectedVariationIndex] = useState(selectedVariation || null)
  const [scriptError, setScriptError] = useState('')
  const [generatedScript, setGeneratedScriptState] = useState(selectedScript || null)
  const [isLocked, setIsLocked] = useState(false)

  const LOCKED_STATUSES = ['video_generating', 'videos_generated', 'video_merged', 'exported']

  useEffect(() => {
    if (!productId) return
    fetchProduct(productId)
      .then(p => { if (LOCKED_STATUSES.includes(p.status)) setIsLocked(true) })
      .catch(() => {})
  }, [productId])

  const handleGenerate = async () => {
    setIsGenerating(true)
    setScriptError('')
    setVariations([])
    setSelectedVariationIndex(null)
    setGeneratedScriptState(null)
    try {
      const scripts = await generateScripts(productId, selectedTone)
      setVariations(scripts)
      if (scripts && scripts.length > 0) {
        handleSelectVariation(scripts[0])
      }
    } catch (err) {
      setScriptError(err.message || 'Script generation failed.')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleSelectVariation = (v) => {
    setSelectedVariationIndex(v.variation)
    const scriptData = {
      title: `Variation ${v.variation}`,
      tone: v.tone,
      hook: { label: 'Hook', text: v.hook },
      body: { label: 'Body', text: v.body },
      cta:  { label: 'CTA',  text: v.cta },
    }
    setGeneratedScriptState(scriptData)
    setSelectedScript(scriptData)
    setSelectedVariation(v.variation)
  }

  return (
    <WorkflowLayout
      currentStep={4}
      stepName="Narrative"
      title={<>Architect Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-indigo-500 italic pr-2">Message</span></>}
      subtitle="Define the psychological tone of your production. Our engine crafts scripts optimized for viral retention."
      onStepClick={navigate}
    >
      <div className="max-w-6xl mx-auto relative pb-32">

        {/* ── TONE MATRIX ── */}
        <div className="mb-20">
          <div className="flex items-center gap-6 mb-12 px-4">
             <div className="w-12 h-12 rounded-2xl bg-[#1e1b4b] flex items-center justify-center text-white shadow-xl">
               <Type size={22} strokeWidth={2.5} />
             </div>
             <div>
               <h3 className="text-sm font-black uppercase tracking-[0.2em] text-[#1e1b4b]">Tone Selection Matrix</h3>
               <p className="text-xs text-slate-500 font-extrabold tracking-tight mt-1 uppercase opacity-80">Define the audience resonance</p>
             </div>
          </div>

          <div className={`grid grid-cols-2 md:grid-cols-5 gap-8 ${isLocked ? 'pointer-events-none opacity-40' : ''}`}>
            {TONES.map((tone) => {
              const Icon = tone.icon
              const isSelected = selectedTone === tone.id
              return (
                <button
                  key={tone.id}
                  onClick={() => setSelectedTone(tone.id)}
                  disabled={isLocked}
                  className={`flex flex-col items-center justify-center gap-6 aspect-square rounded-[2.5rem] border-2 transition-all duration-500 p-6 text-center ${
                    isSelected 
                    ? 'border-[#1e1b4b] bg-white shadow-[0_30px_60px_-12px_rgba(30,27,75,0.2)] scale-110 z-10' 
                    : 'border-slate-200 bg-slate-50/50 hover:bg-white hover:border-indigo-200 hover:scale-105 shadow-sm'
                  }`}
                >
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${isSelected ? 'bg-indigo-50 shadow-inner' : 'bg-white'}`}>
                    <Icon size={28} className={isSelected ? tone.color : 'text-slate-500'} strokeWidth={2.5} />
                  </div>
                  <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${isSelected ? 'text-[#1e1b4b]' : 'text-slate-600 group-hover:text-[#1e1b4b]'}`}>{tone.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* ── CENTRAL ACTION UNIT ── */}
        <div className="bento-card mb-12">
            <div className="flex flex-col md:flex-row items-center justify-between gap-10">
               <div className="flex items-center gap-8">
                  <div className="w-16 h-16 rounded-[2rem] bg-indigo-50 flex items-center justify-center shadow-inner">
                     <Sparkles size={28} className="text-indigo-500" strokeWidth={2.5} />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black italic tracking-tighter text-[#1e1b4b]">Script Synthesis Engine</h3>
                    <p className="text-slate-500 text-[11px] font-extrabold uppercase tracking-[0.2em] mt-1 opacity-80">Optimized for Viral Retention Metrics</p>
                  </div>
               </div>
               
               {isLocked ? (
                 <div className="flex items-center gap-6 p-6 rounded-[2rem] bg-amber-50 border-2 border-amber-100 text-amber-700">
                   <Lock size={20} strokeWidth={3} />
                   <div>
                     <p className="text-[10px] font-black uppercase tracking-widest leading-none">Preservation Active</p>
                     <p className="text-[10px] font-bold opacity-60 mt-1 uppercase">Production locked for final render</p>
                   </div>
                 </div>
               ) : (
                 <button 
                   onClick={handleGenerate}
                   disabled={isGenerating}
                   className="btn-expert text-xl px-16 py-6"
                 >
                   {isGenerating ? 'Synthesizing...' : 'Generate Narrative'}
                   <ChevronRight size={24} strokeWidth={3} />
                 </button>
               )}
            </div>
        </div>

        {/* ── FEEDBACK NODES ── */}
        <AnimatePresence>
          {scriptError && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-10 p-8 rounded-[2.5rem] bg-red-50 border-2 border-red-100 flex items-center gap-6 max-w-4xl mx-auto"
            >
              <AlertCircle size={24} className="text-red-500" strokeWidth={3} />
              <p className="text-red-600 text-xs font-black uppercase tracking-widest leading-loose">{scriptError}</p>
            </motion.div>
          )}

          {generatedScript && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-12 p-8 rounded-[2.5rem] bg-emerald-50 border-2 border-emerald-100 flex flex-col md:flex-row items-center gap-10 max-w-5xl mx-auto"
            >
              <div className="flex items-center gap-6 flex-1">
                 <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center shadow-lg">
                    <CheckCircle2 size={28} className="text-emerald-500" strokeWidth={3} />
                 </div>
                 <div>
                    <h4 className="text-emerald-600 text-xs font-black uppercase tracking-widest leading-none">Logic Ready</h4>
                    <p className="text-slate-600 text-xs font-extrabold mt-2 uppercase opacity-90">
                      Crafted with <span className="text-[#1e1b4b] font-black">{TONES.find(t => t.id === selectedTone)?.label}</span> tone protocols.
                    </p>
                 </div>
              </div>
              <button
                onClick={() => navigate('/video-gen')}
                className="btn-expert bg-emerald-600 text-sm py-4 px-10 shadow-emerald-900/10"
              >
                Enter Storyboard
                <ChevronRight size={18} strokeWidth={3.5} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Studio Navigation ── */}
        <div className="mt-40 pt-20 border-t border-slate-200/60 flex justify-between items-center">
          <button 
            onClick={() => navigate('/compose')} 
            className="text-slate-400 hover:text-[#1e1b4b] transition-all font-black text-[12px] tracking-[0.4em] uppercase flex items-center gap-6 group"
          >
            <div className="w-10 h-10 rounded-full border border-slate-100 flex items-center justify-center group-hover:border-indigo-200 group-hover:bg-indigo-50">
               <ArrowLeft size={16} strokeWidth={3} />
            </div>
            Back to Fusion
          </button>
          
          <button
            onClick={() => navigate('/video-gen')}
            disabled={!generatedScript}
            className={`flex items-center gap-6 font-black tracking-[0.3em] text-[12px] uppercase transition-all ${generatedScript ? 'text-[#1e1b4b] hover:gap-8' : 'text-slate-200 cursor-not-allowed'}`}
          >
            CONTINUE
            <ChevronRight size={18} strokeWidth={3.5} />
          </button>
        </div>
      </div>
    </WorkflowLayout>
  )
}
