import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import ProgressStepper from '../common/ProgressStepper';
import { useAdaura } from '../../context/AdauraContext';

const C = {
  bg: 'var(--color-bg)',
  textPrimary: 'var(--text-primary)',
  textSecondary: 'var(--text-secondary)',
  purple: 'var(--brand-purple)',
  blue: 'var(--brand-blue)',
};

/**
 * WorkflowLayout — High-end editorial environment for the AdAura pipeline.
 */
export default function WorkflowLayout({ 
  currentStep, 
  stepName, 
  title, 
  subtitle, 
  children, 
  onStepClick 
}) {
  const { maxCompletedStep, setMaxCompletedStep } = useAdaura()

  useEffect(() => {
    if (currentStep > maxCompletedStep) {
      setMaxCompletedStep(currentStep)
    }
  }, [currentStep])

  return (
    <motion.div
      className="min-h-screen w-full flex flex-col relative overflow-hidden selection:bg-purple-100 selection:text-purple-600"
      style={{ backgroundColor: C.bg }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      {/* Designer Background Aura */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="aura-blur w-[60vw] h-[60vw] -top-[10%] -left-[10%]" style={{ background: 'var(--brand-purple)' }} />
        <div className="aura-blur w-[50vw] h-[50vw] top-[20%] -right-[15%]" style={{ background: 'var(--brand-blue)', animationDelay: '-5s' }} />
        <div className="aura-blur w-[45vw] h-[45vw] -bottom-[10%] left-[10%]" style={{ background: 'var(--brand-pink)', animationDelay: '-10s' }} />
      </div>

      <section className="pt-24 pb-32 relative z-10 px-6 sm:px-10 lg:px-16">
        <div className="w-full max-w-[1200px] mx-auto">
          {/* Stepper with designer spacing */}
          <div className="mb-20">
            <ProgressStepper currentStep={currentStep} maxCompletedStep={maxCompletedStep} onStepClick={onStepClick} />
          </div>

          {/* Editorial Header Section */}
          <motion.div 
            className="text-center mb-20" 
            initial={{ opacity: 0, y: 30 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="inline-flex items-center gap-4 px-6 py-2.5 rounded-full bg-white border border-slate-100 shadow-sm mb-12">
               <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
               <span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">
                 PHASE {currentStep} <span className="opacity-20">/</span> 07 — {stepName}
               </span>
            </div>
            
            <h1 className="text-6xl md:text-8xl font-black mb-8 tracking-tighter leading-[0.95] text-[#1e1b4b]">
              {title}
            </h1>
            
            {subtitle && (
              <p className="text-xl md:text-2xl max-w-3xl mx-auto text-slate-500 font-light leading-relaxed tracking-tight">
                {subtitle}
              </p>
            )}
          </motion.div>

          {/* Main Production Area */}
          <div className="relative z-10 w-full min-h-[500px]">
            {children}
          </div>

          {/* High-End Studio Footer */}
          <footer className="mt-40 border-t border-slate-200/60 pt-20 flex flex-col md:flex-row justify-between items-center gap-10">
            <div className="flex flex-col gap-2">
               <p className="text-[12px] font-black uppercase tracking-[0.4em] text-[#1e1b4b]">AD AURA STUDIO</p>
               <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em]">Crafted by Human Experts • Scale Unlimited</p>
            </div>
            
            <div className="flex items-center gap-12">
              <div className="flex flex-col items-end gap-1 group">
                <span className="text-[9px] font-black uppercase tracking-[0.3em] text-emerald-500">ENGINE STATUS</span>
                <span className="text-[11px] font-bold text-slate-500 opacity-60 group-hover:opacity-100 transition-opacity">VEO 3.1 FAST • ACTIVE</span>
              </div>
            </div>
          </footer>
        </div>
      </section>
    </motion.div>
  );
}
