import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';

/**
 * PageTransition Component
 * Provides a high-end, professional pastel "Cloud" transition.
 * Uses GSAP for high-performance, flicker-free animations.
 */
const PageTransition = ({ isExiting, onComplete }) => {
  const overlayRef = useRef(null);
  const cloud1Ref = useRef(null);
  const cloud2Ref = useRef(null);
  const cloud3Ref = useRef(null);
  const textItemsRef = useRef([]);

  useEffect(() => {
    if (isExiting) {
      const tl = gsap.timeline({ 
        onComplete: () => {
          if (onComplete) onComplete();
        }
      });
      
      // Initial Setup — Hardware accelerated
      gsap.set(overlayRef.current, { 
        opacity: 0,
        pointerEvents: 'auto',
        backgroundColor: '#f8faff',
        display: 'flex',
        force3D: true
      });
      
      gsap.set([cloud1Ref.current, cloud2Ref.current, cloud3Ref.current], {
        opacity: 0,
        scale: 0.8,
        force3D: true
      });

      gsap.set(textItemsRef.current, {
        opacity: 0,
        y: 20,
        display: 'none'
      });

      // 1. Fade in the background overlay quickly (Faster)
      tl.to(overlayRef.current, {
        opacity: 1,
        duration: 0.25,
        ease: "power2.out"
      });

      // 2. Pulse the clouds in (Faster)
      tl.to([cloud1Ref.current, cloud2Ref.current, cloud3Ref.current], {
        opacity: (i) => [0.4, 0.3, 0.2][i],
        scale: 1,
        duration: 0.8,
        ease: "power2.out",
        stagger: 0.05
      }, "-=0.15");

      // 3. Start the looping pulsing of clouds (independent)
      gsap.to(cloud1Ref.current, { scale: 1.2, x: 20, y: 10, duration: 4, repeat: -1, yoyo: true, ease: "sine.inOut" });
      gsap.to(cloud2Ref.current, { scale: 1.1, x: -20, y: -10, duration: 5, repeat: -1, yoyo: true, ease: "sine.inOut", delay: 0.5 });
      gsap.to(cloud3Ref.current, { scale: 1.3, x: 10, y: -20, duration: 6, repeat: -1, yoyo: true, ease: "sine.inOut", delay: 1 });

      // 4. Sequential Loading Text Animation (Optimized for no-pause)
      textItemsRef.current.forEach((el, i) => {
        if (!el) return;
        tl.set(el, { display: 'block' })
          .to(el, {
            opacity: 1,
            y: 0,
            duration: 0.25,
            ease: "power2.out"
          }, ">-0.05")
          .to(el, {
            opacity: 0,
            y: -10,
            duration: 0.2,
            ease: "power2.in"
          }, "+=0.35")
          .set(el, { display: 'none' });
      });

      // No Final Hold — Immediate release for seamless handoff
      tl.to(overlayRef.current, {
        opacity: 1,
        duration: 0.01 
      });

    } else {
      // Direct hide when not active
      gsap.set(overlayRef.current, { 
        opacity: 0, 
        pointerEvents: 'none',
        display: 'none'
      });
    }
    
    // Cleanup any running tweens on unmount
    return () => {
      gsap.killTweensOf([cloud1Ref.current, cloud2Ref.current, cloud3Ref.current, overlayRef.current]);
    };
  }, [isExiting, onComplete]);

  const loadingLines = [
    "Rolling cameras…",
    "Matching the vibe…",
    "Studio Ready."
  ];

  return (
    <div 
      ref={overlayRef}
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center opacity-0 pointer-events-none overflow-hidden"
      style={{ backgroundColor: '#f8faff', willChange: 'opacity' }}
    >
      {/* Aesthetic cloud backgrounds using GSAP for hardware-accelerated pulsing */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div 
          ref={cloud1Ref}
          className="absolute top-[10%] left-[5%] w-[80vw] h-[80vw] rounded-full blur-[120px] will-change-transform"
          style={{ background: 'radial-gradient(circle, #a594f9 0%, transparent 70%)' }}
        />
        <div 
          ref={cloud2Ref}
          className="absolute bottom-[5%] right-[5%] w-[70vw] h-[70vw] rounded-full blur-[140px] will-change-transform"
          style={{ background: 'radial-gradient(circle, #73c2fb 0%, transparent 70%)' }}
        />
        <div 
          ref={cloud3Ref}
          className="absolute top-[30%] right-[20%] w-[50vw] h-[50vw] rounded-full blur-[100px] will-change-transform"
          style={{ background: 'radial-gradient(circle, #ff9aa2 0%, transparent 70%)' }}
        />
      </div>

      {/* Sequential Loading Text */}
      <div className="relative z-10 h-16 flex flex-col items-center justify-center">
        {loadingLines.map((line, i) => (
          <div 
            key={i}
            ref={el => textItemsRef.current[i] = el}
            className="absolute text-[var(--color-accent-purple)] text-4xl font-black tracking-[0.25em] italic whitespace-nowrap opacity-0 select-none"
            style={{ textShadow: '0 10px 40px rgba(165,148,249,0.15)', willChange: 'transform, opacity' }}
          >
            {line}
          </div>
        ))}
      </div>

      {/* Ultra Subtle Grain */}
      <div className="absolute inset-0 opacity-[0.015] pointer-events-none bg-[url('https://grainy-gradients.vercel.app/noise.svg')] blend-soft-light" />
    </div>
  );
};

export default PageTransition;
