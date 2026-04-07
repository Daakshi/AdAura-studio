import React from 'react';
import { motion } from 'framer-motion';

const PremiumLoader = ({ message = "Loading AdAura Studio..." }) => {
  return (
    <div className="fixed inset-0 z-[999] flex flex-col items-center justify-center bg-[var(--color-bg)] overflow-hidden">
      {/* Soft Ambient Background Elements */}
      <div className="absolute inset-0 pointer-events-none">
        <motion.div 
          className="absolute top-1/4 left-1/4 w-[40vw] h-[40vw] rounded-full opacity-10" 
          style={{ background: 'radial-gradient(circle, var(--color-accent-purple) 0%, transparent 70%)', filter: 'blur(80px)' }}
          animate={{ scale: [1, 1.2, 1], opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: 6, repeat: Infinity }}
        />
        <motion.div 
          className="absolute bottom-1/4 right-1/4 w-[30vw] h-[30vw] rounded-full opacity-10" 
          style={{ background: 'radial-gradient(circle, var(--color-accent-blue) 0%, transparent 70%)', filter: 'blur(100px)' }}
          animate={{ scale: [1.2, 1, 1.2], opacity: [0.05, 0.15, 0.05] }}
          transition={{ duration: 8, repeat: Infinity, delay: 1 }}
        />
      </div>

      {/* Main Loader Content */}
      <div className="relative flex flex-col items-center">
        {/* Aesthetic Animated Ring */}
        <div className="relative w-32 h-32 mb-12">
          {/* Outer Ring */}
          <motion.div 
            className="absolute inset-0 rounded-full border-[2.5px] border-gray-100"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          />
          {/* Rotating Highlight Ring */}
          <motion.div 
            className="absolute inset-0 rounded-full border-[2.5px] border-transparent"
            style={{ borderTopColor: 'var(--color-accent-purple)', borderRightColor: 'var(--color-accent-blue)' }}
            animate={{ rotate: 360 }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
          />
          
          {/* Central Pulsing Branding */}
          <div className="absolute inset-4 rounded-full bg-white shadow-xl shadow-[var(--color-accent-purple)]/10 flex items-center justify-center overflow-hidden">
            <motion.div
              className="w-full h-full p-2"
              animate={{ scale: [0.95, 1.05, 0.95] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            >
              <img 
                src="/logo.jpg" 
                alt="AdAura" 
                className="w-full h-full object-cover rounded-full scale-[1.7]" 
              />
            </motion.div>
          </div>
        </div>

        {/* Text Area */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-center"
        >
          <h2 className="text-2xl font-black tracking-tight text-[var(--color-text-main)] mb-3">
            AdAura <span className="text-[var(--color-accent-purple)] font-medium">Studio</span>
          </h2>
          <div className="flex flex-col items-center gap-4">
             <motion.p 
               className="text-[14px] font-bold text-[var(--color-text-sub)] uppercase tracking-[0.4em] mb-4"
               animate={{ opacity: [0.4, 1, 0.4] }}
               transition={{ duration: 2, repeat: Infinity }}
             >
               {message}
             </motion.p>
             
             {/* New Sleek Progress Bar */}
             <div className="w-48 h-[3px] bg-gray-100 rounded-full overflow-hidden">
               <motion.div 
                 className="h-full bg-gradient-to-r from-[var(--color-accent-purple)] to-[var(--color-accent-blue)]"
                 animate={{ x: ["-100%", "100%"] }}
                 transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
               />
             </div>
          </div>
        </motion.div>
      </div>

      {/* Aesthetic Footer for expert look */}
      <div className="absolute bottom-12 text-[10px] font-black uppercase tracking-[0.5em] text-[var(--color-text-sub)] opacity-40">
        AI Driven Production Pipeline
      </div>
    </div>
  );
};

export default PremiumLoader;
