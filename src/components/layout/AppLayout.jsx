import { useLocation, Outlet } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import Navbar from './Navbar'

const pageVariants = {
  initial: { opacity: 0, scale: 0.98 },
  animate: { 
    opacity: 1, 
    scale: 1, 
    transition: { 
      duration: 0.4, 
      ease: "easeOut"
    } 
  },
  exit: { opacity: 0, scale: 1.02, transition: { duration: 0.2 } },
}

const itemVariants = {
  initial: { opacity: 0, y: 15 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } }
}

export default function AppLayout() {
  const location = useLocation()
  const contentRef = useRef(null)

  useEffect(() => {
    // Highly optimized GSAP "Assembly" for zero-lag entrance
    if (contentRef.current) {
      const elements = contentRef.current.querySelectorAll('.animate-on-mount');
      if (elements.length > 0) {
        gsap.fromTo(elements, 
          { 
            opacity: 0, 
            y: 20,
            scale: 0.98,
            transformPerspective: 1000
          }, 
          { 
            opacity: 1, 
            y: 0, 
            scale: 1,
            duration: 0.6, 
            stagger: 0.05, 
            ease: "power2.out",
            clearProps: "all"
          }
        );
      }
    }
  }, [location.pathname])

  return (
    <div className="min-h-screen relative overflow-x-hidden bg-[var(--color-bg)]">
      {/* ── Shiny glassy overlay and ambient glows ── */}
      <div className="glassy-bg-overlay" aria-hidden="true" />
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 left-1/3 w-[500px] h-[500px] bg-purple-400/10 rounded-full blur-[100px]" />
        <div className="absolute top-1/2 -right-20 w-[400px] h-[400px] bg-blue-400/8 rounded-full blur-[90px]" />
        <div className="absolute bottom-0 left-10 w-[300px] h-[300px] bg-pink-300/10 rounded-full blur-[80px]" />
      </div>

      <Navbar />

      {/* ── Page content ── */}
      <main className="relative z-10 min-h-screen" ref={contentRef}>
        <Outlet />
      </main>
    </div>
  )
}
