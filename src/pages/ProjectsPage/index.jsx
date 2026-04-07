import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { fetchProjects } from '../../services/api';
import { useAdaura } from '../../context/AdauraContext';
import PremiumLoader from '../../components/common/PremiumLoader';
import ShimmerCard from '../../components/common/ShimmerCard';

/* ── Pastel Dream Creative Palette ── */
const C = {
  bg: '#f8faff',
  surface: '#ffffff',
  accent: '#a594f9', 
  blue: '#73c2fb',
  pink: '#ff9aa2',
  yellow: '#ffecb3',
  textMain: '#2d3436',
  textSub: '#636e72',
};

const TILTS = [2, -2, 3, -3, 1, -1, 4];

/** Map an ai_products status value to the route the user should resume at. */
function resumeRoute(status) {
  switch (status) {
    case 'exported':
    case 'video_merged':       return '/export';
    case 'videos_generated':   return '/preview';
    case 'video_generating':   return '/preview';
    case 'veo3_prompts_generated': return '/preview';
    case 'scripts_generated':  return '/video-gen';
    case 'image_generated':    return '/script';
    // 'completed' was incorrectly set by the old backend after image generation
    case 'completed':          return '/script';
    case 'avatar_selected':    return '/compose';
    case 'pending':
    default:                   return '/gender';
  }
}

/** Map status to the highest step number the user has completed. */
function statusToMaxStep(status) {
  switch (status) {
    case 'exported':
    case 'video_merged':             return 7;
    case 'videos_generated':         return 6;
    case 'veo3_prompts_generated':
    case 'video_generating':         return 5;
    case 'scripts_generated':        return 4;
    case 'image_generated':
    case 'completed':                return 3;
    case 'avatar_selected':          return 2;
    case 'pending':
    default:                         return 1;
  }
}

/* ─────────────────────────────────────────
   ProjectCard
 ───────────────────────────────────────── */
const ProjectCard = ({ project, tiltDeg, scrollYProgress, onResume }) => {
  const rotate = useTransform(scrollYProgress, [0, 0.6], [tiltDeg, 0]);

  // Cycle through product images if there are multiple
  const allImages = project.all_images?.length ? project.all_images : (project.thumbnail_url ? [project.thumbnail_url] : [])
  const [imgIdx, setImgIdx] = useState(0)
  useEffect(() => {
    if (allImages.length <= 1) return
    const t = setInterval(() => setImgIdx(i => (i + 1) % allImages.length), 2500)
    return () => clearInterval(t)
  }, [allImages.length])
  const displayImg = allImages[imgIdx] || ''

  return (
    <motion.div
      onClick={onResume}
      className="relative animate-on-mount w-[220px] md:w-[260px] rounded-[32px] overflow-hidden cursor-pointer flex-shrink-0 group"
      style={{
        aspectRatio: '10/14',
        rotate,
        boxShadow: `0 10px 40px rgba(165,148,249,0.1), 0 0 0 1px rgba(165,148,249,0.05)`,
        background: 'white',
      }}
      whileHover={{
        scale: 1.02,
        y: -10,
        boxShadow: `0 30px 60px rgba(165,148,249,0.2), 0 0 0 2px ${C.accent}`
      }}
      transition={{ type: 'spring', stiffness: 300, damping: 25 }}
    >
      <div className="absolute inset-2 rounded-[24px] overflow-hidden bg-gray-50">
        <img
          src={displayImg}
          alt={project.title}
          className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-110"
          onError={(e) => { e.target.style.display = 'none'; }}
        />
      </div>

      {/* multi-image dots */}
      {allImages.length > 1 && (
        <div className="absolute top-5 left-5 z-20 flex gap-1.5">
          {allImages.map((_, i) => (
            <div
              key={i}
              className="rounded-full transition-all duration-300"
              style={{
                width: i === imgIdx ? 16 : 6,
                height: 6,
                background: i === imgIdx ? C.accent : 'rgba(255,255,255,0.4)',
              }}
            />
          ))}
        </div>
      )}

      {/* no-thumbnail placeholder */}
      {!displayImg && (
        <div className="absolute inset-0 flex items-center justify-center" style={{ background: '#f3f4f6' }}>
          <span className="text-5xl opacity-20">🎬</span>
        </div>
      )}

      {/* gradient overlay */}
      <div
        className="absolute inset-0"
        style={{ background: `linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 50%)` }}
      />

      {/* Status badge */}
      {project.status && (
        <div className="absolute top-5 right-5 z-20">
          {(() => {
            const isExported  = project.status === 'exported' || project.status === 'video_merged';
            const isClipsDone = project.status === 'videos_generated';
            const isScripts   = project.status === 'scripts_generated' || project.status === 'veo3_prompts_generated';
            const isImage     = project.status === 'image_generated';
            const isAvatar    = project.status === 'avatar_selected';
            const isVideo     = project.status === 'video_generating';
            const badgeColor  = isExported ? C.blue : isClipsDone || isScripts || isVideo ? C.accent : C.pink;
            const label = isExported        ? 'Video Ready'
                        : isClipsDone       ? 'Clips Ready'
                        : isVideo           ? 'Rendering…'
                        : isScripts         ? 'Scripts Ready'
                        : isImage           ? 'Image Ready'
                        : isAvatar          ? 'Avatar Set'
                        : 'In Progress';
            return (
              <span
                className="text-[10px] font-bold tracking-[0.15em] uppercase px-2.5 py-1 rounded-full backdrop-blur-md"
                style={{
                  background: `${badgeColor}15`,
                  color: badgeColor,
                  border: `1px solid ${badgeColor}30`,
                }}
              >
                {label}
              </span>
            );
          })()}
        </div>
      )}

      {/* Title + date */}
      <div className="absolute bottom-5 left-6 right-6">
        <p className="font-bold text-[17px] tracking-tight leading-tight" style={{ color: 'white' }}>
          {project.title}
        </p>
        {project.updated_at && (
          <p className="text-[11px] mt-1 opacity-70" style={{ color: 'white' }}>
            {new Date(project.updated_at).toLocaleString(undefined, {
              day: '2-digit', month: 'short', year: 'numeric'
            })}
          </p>
        )}
      </div>
    </motion.div>
  );
};

/* ─────────────────────────────────────────
   ProjectsPage
───────────────────────────────────────── */
const ProjectsPage = () => {
  const navigate = useNavigate();
  const { setProductId, setMaxCompletedStep, resetContext } = useAdaura();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const { scrollYProgress } = useScroll();

  const handleResume = (project) => {
    setProductId(project.id);
    setMaxCompletedStep(statusToMaxStep(project.status));
    navigate(resumeRoute(project.status));
  };

  useEffect(() => {
    fetchProjects()
      .then((data) => setProjects(data))
      .catch((err) => console.error('[ProjectsPage] Failed to load projects:', err))
      .finally(() => setLoadingProjects(false));
  }, []);

  useEffect(() => {
    if (sessionStorage.getItem('scroll_to_gallery') === 'true') {
      sessionStorage.removeItem('scroll_to_gallery');
      setTimeout(() => {
        document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth' });
      }, 300);
    }
  }, []);

  const handleCreateProject = () => {
    resetContext()
    navigate('/product-details')
  };

  return (
    <motion.div
      className="min-h-screen w-full font-sans transition-colors duration-700 m-0 p-0"
      style={{ backgroundColor: C.bg }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      {/* ───────── HERO BANNER ───────── */}
      <section
        className="pb-6"
        style={{ paddingLeft: '25px', paddingRight: '25px', paddingTop: '90px' }}
      >
        <div
          className="w-full h-[320px] md:h-[480px] rounded-[48px] relative overflow-hidden"
          style={{
            boxShadow: `0 30px 60px rgba(165,148,249,0.15), inset 0 0 0 1px rgba(255,255,255,0.8)`
          }}
        >
          <video
            src="/assets/videos/Woman_holding_perfume_202604010005.mp4"
            className="absolute inset-0 w-full h-full object-cover opacity-80"
            autoPlay muted loop playsInline
          />

          {/* New Soft Gradient Overlay for light mode look */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `linear-gradient(135deg, rgba(165,148,249,0.1) 0%, rgba(115,194,251,0.1) 100%)`,
            }}
          />

          {/* Aesthetic text overlay */}
          <div className="absolute animate-on-mount bottom-10 left-10 md:bottom-12 md:left-14 z-20 max-w-[80%]">
            <h2 className="font-serif italic font-medium text-6xl md:text-9xl leading-none tracking-tighter"
              style={{ color: '#2d3436', mixBlendMode: 'multiply' }}>
              AdAura
            </h2>
            <div className="mt-6 flex items-center gap-4">
              <div className="h-px w-12 bg-gray-400" />
              <p className="font-sans text-[10px] md:text-xs font-semibold tracking-[0.4em] uppercase text-gray-500">
                Crafting Aesthetic Excellence
              </p>
            </div>
          </div>

          <div className="absolute bottom-12 right-12 md:right-24 z-20 hidden md:block">
            <p className="text-gray-400 text-xs font-light max-w-[200px] text-right uppercase tracking-widest leading-relaxed">
              Your vision, <br/> reimagined with <br/> Artificial Intelligence
            </p>
          </div>
        </div>
      </section>

      {/* ───────── CREATE BUTTON ───────── */}
      <div className="w-full flex justify-center relative z-20" style={{ marginTop: '-45px' }}>
        <motion.button
          onClick={handleCreateProject}
          className="flex items-center justify-center gap-4 px-10 py-6 rounded-3xl text-[18px] font-semibold tracking-wide cursor-pointer overflow-hidden relative shadow-2xl transition-all duration-300"
          style={{
            background: `linear-gradient(135deg, ${C.accent}, ${C.blue})`,
            color: 'white',
            border: 'none',
          }}
          whileHover={{
            scale: 1.05,
            y: -5,
            boxShadow: `0 25px 50px rgba(165,148,249,0.4)`,
          }}
          whileTap={{ scale: 0.98 }}
        >
          <span className="relative z-10 flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-xl">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </div>
            Generate New Ad
          </span>
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent skew-x-[-20deg] translate-x-[-100%] hover:animate-[shimmer_2s_infinite]" />
        </motion.button>
      </div>

      {/* ───────── LOADING / EMPTY STATES ───────── */}
      {loadingProjects && (
        <div className="w-full px-[40px] mt-24">
          <div className="flex flex-wrap gap-12 justify-center lg:justify-start">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <ShimmerCard key={n} className="w-[220px] md:w-[260px] h-[360px]" />
            ))}
          </div>
        </div>
      )}

      {!loadingProjects && projects.length === 0 && (
        <div className="w-full flex flex-col items-center justify-center mt-24 gap-3">
          <p className="text-lg font-semibold" style={{ color: C.textSub }}>No projects yet</p>
          <p className="text-sm" style={{ color: C.textSub }}>Click "New Project" to create your first ad.</p>
        </div>
      )}

      {!loadingProjects && projects.length > 0 && (
        <div id="gallery" style={{ paddingLeft: '40px', paddingRight: '40px', marginTop: '80px' }}>
          <div className="flex items-center gap-4">
            <div className="flex gap-2 opacity-90">
              <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: C.pink }} />
              <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: C.yellow }} />
              <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: C.blue }} />
            </div>
            <h3
              className="text-[13px] font-black tracking-[0.3em] uppercase"
              style={{ color: C.textMain }}
            >
              Project Gallery
            </h3>
            <div className="h-px flex-1 bg-gradient-to-r from-[var(--color-border)] to-transparent ml-4" />
          </div>
        </div>
      )}

      {!loadingProjects && projects.length > 0 && (
        <div
          className="pb-40 animate-on-mount"
          style={{ paddingLeft: '40px', paddingRight: '40px', marginTop: '40px', paddingBottom: '160px' }}
        >
          <div className="flex flex-wrap gap-12 justify-center lg:justify-start">
            {projects.map((project, idx) => (
              <ProjectCard
                key={project.id}
                project={project}
                tiltDeg={TILTS[idx % TILTS.length]}
                scrollYProgress={scrollYProgress}
                onResume={() => handleResume(project)}
              />
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default ProjectsPage;