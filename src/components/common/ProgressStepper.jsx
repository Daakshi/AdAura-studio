import React from 'react'
import { motion } from 'framer-motion'

const STEPS = [
  { id: 1, label: 'Details' },
  { id: 2, label: 'Avatar' },
  { id: 3, label: 'Compose' },
  { id: 4, label: 'Script' },
  { id: 5, label: 'Storyboard' },
  { id: 6, label: 'Preview' },
  { id: 7, label: 'Export' },
]

/**
 * ProgressStepper — Shows the current step in the 7-step workflow.
 *
 * @param {number} currentStep — Active step number (1–7).
 */
export default function ProgressStepper({ currentStep, maxCompletedStep = 0, onStepClick }) {
  const stepRoutes = {
    1: '/product-details',
    2: '/gender',
    3: '/compose',
    4: '/script',
    5: '/video-gen',
    6: '/preview',
    7: '/export',
  }

  const brandColors = {
    active: '#a594f9',
    completed: '#73c2fb',
    inactive: '#e0e7ff',
    textMain: '#1e1b4b',
    textSub: '#94a3b8'
  }

  return (
    <div className="w-full flex items-center justify-center gap-2 py-4 mb-12">
      {STEPS.map((step, idx) => {
        const isActive = step.id === currentStep
        const isCompleted = step.id < currentStep || step.id <= maxCompletedStep
        const isLast = idx === STEPS.length - 1
        const canNavigate = isCompleted && !isActive && typeof onStepClick === 'function'

        return (
          <React.Fragment key={step.id}>
            <motion.div
              className={[
                'flex flex-col items-center gap-3 min-w-[90px] transition-all duration-300',
                canNavigate ? 'cursor-pointer' : 'cursor-default',
              ].join(' ')}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.05 }}
              onClick={() => {
                if (canNavigate) onStepClick(stepRoutes[step.id])
              }}
            >
              <div className="relative">
                <motion.div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 border shadow-sm"
                  style={{
                    borderColor: isActive ? brandColors.active : isCompleted ? brandColors.completed : brandColors.inactive,
                    background: isActive
                      ? 'rgba(165, 148, 249, 0.1)'
                      : isCompleted
                      ? brandColors.completed
                      : 'rgba(255,255,255,0.8)',
                    color: isActive ? brandColors.active : isCompleted ? '#ffffff' : brandColors.textSub,
                  }}
                  animate={isActive ? { 
                    boxShadow: [
                      '0 0 0px rgba(165,148,249,0)',
                      '0 0 20px rgba(165,148,249,0.2)',
                      '0 0 0px rgba(165,148,249,0)'
                    ]
                  } : {}}
                  transition={isActive ? { duration: 2, repeat: Infinity } : {}}
                >
                  {isCompleted ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  ) : step.id}
                </motion.div>
                
                {isActive && (
                  <motion.div 
                    className="absolute -inset-1 rounded-full border border-purple-400/30"
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1.1, opacity: 1 }}
                    transition={{ duration: 1, repeat: Infinity, yoyo: true }}
                  />
                )}
              </div>
              
              <span 
                className="text-[10px] font-black uppercase tracking-[0.2em]" 
                style={{ color: isActive ? brandColors.active : isCompleted ? brandColors.completed : brandColors.textSub }}
              >
                {step.label}
              </span>
            </motion.div>

            {!isLast && (
              <div 
                className="flex-1 h-[2px] rounded-full max-w-[50px] mx-1" 
                style={{ 
                  background: isCompleted 
                    ? `linear-gradient(to right, ${brandColors.completed}, ${idx + 2 <= currentStep ? brandColors.completed : brandColors.inactive})` 
                    : brandColors.inactive 
                }} 
              />
            )}
          </React.Fragment>
        )
      })}
    </div>
  )
}
