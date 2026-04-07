import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAdaura } from '../../context/AdauraContext';
import WorkflowLayout from '../../components/layout/WorkflowLayout';
import { createProduct, updateProduct, fetchProduct } from '../../services/api';
import { Lock, Plus, X, Upload, CheckCircle2, ChevronRight, Layout, Zap, Users } from 'lucide-react';

const C = {
  bg: '#f8faff',
  surface: 'rgba(255, 255, 255, 0.7)',
  purple: '#a594f9',
  blue: '#73c2fb',
  pink: '#ff9aa2',
  textMain: '#1e1b4b',
  textSub: '#64748b',
  border: 'rgba(165,148,249,0.15)',
};

const PLATFORMS = [
  {
    id: 'instagram',
    label: 'Instagram Reels',
    desc: 'Vertical 9:16 — Perfect for viral engagement',
    icon: (
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#f09433] via-[#e6683c] to-[#bc1888] flex items-center justify-center shadow-lg">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>
      </div>
    ),
  },
  {
    id: 'youtube',
    label: 'YouTube Shorts',
    desc: 'Impactful short-form video for diverse reach',
    icon: (
      <div className="w-10 h-10 rounded-xl bg-red-600 flex items-center justify-center shadow-lg">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.42a2.78 2.78 0 0 0-1.94 2C1 8.14 1 12 1 12s0 3.86.42 5.58a2.78 2.78 0 0 0 1.94 2c1.72.42 8.6.42 8.6.42s6.88 0 8.6-.42a2.78 2.78 0 0 0 1.94-2C23 15.86 23 12 23 12s0-3.86-.42-5.58z"></path><polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02"></polygon></svg>
      </div>
    ),
  },
];

const AUDIENCES = [
  'Tech Enthusiasts', 'Eco-Conscious Shoppers', 'Luxury Travelers', 'Fitness Freaks', 'Modern Families', 'Home Office Pros', 'Beauty & Skincare'
];

const FormSection = ({ label, icon: Icon, children, description }) => (
  <motion.div
    className="w-full max-w-5xl mx-auto mb-16"
    initial={{ opacity: 0, y: 40 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true }}
    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
  >
    <div className="flex items-center gap-6 mb-6 px-4">
      <div className="w-12 h-12 rounded-2xl bg-[#1e1b4b] flex items-center justify-center text-white shadow-xl">
        <Icon size={22} strokeWidth={2.5} />
      </div>
      <div>
        <h3 className="text-sm font-black uppercase tracking-[0.2em] text-[#1e1b4b]">{label}</h3>
        {description && <p className="text-xs text-slate-400 font-bold tracking-tight mt-1 uppercase opacity-60">{description}</p>}
      </div>
    </div>
    
    <div className="bento-card">
      {children}
    </div>
  </motion.div>
);

export default function ProductDetailsPage() {
  const navigate = useNavigate();
  const { productData, setProductData, setProductId, productId } = useAdaura();
  const [productName, setProductName] = useState(productData?.name || '');
  const [description, setDescription] = useState(productData?.description || '');
  const [selectedAudiences, setAudiences] = useState(productData?.targetAudience ? [productData?.targetAudience] : []);
  const [platform, setPlatform] = useState(productData?.platform?.toLowerCase() || 'instagram');
  const [images, setImages] = useState(productData?.imageUrl ? [productData?.imageUrl] : []);
  const [isDragging, setIsDragging] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [tagInput, setTagInput] = useState('');
  const fileRef = useRef(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');
  const [isLocked, setIsLocked] = useState(false);

  const LOCKED_STATUSES = ['video_generating', 'videos_generated', 'video_merged', 'exported'];

  useEffect(() => {
    if (!productId) return;
    fetchProduct(productId)
      .then((product) => {
        if (product.product_type)         setProductName(product.product_type);
        if (product.product_description)   setDescription(product.product_description);
        if (product.target_audience)       setAudiences(product.target_audience.split(',').map(s => s.trim()).filter(Boolean));
        if (product.platform)              setPlatform(product.platform.toLowerCase());
        if (product.product_image) {
          const allImgs = [
            product.product_image,
            ...(Array.isArray(product.extra_product_images) ? product.extra_product_images : []),
          ].filter(Boolean)
          setImages(allImgs)
        }
        if (LOCKED_STATUSES.includes(product.status)) setIsLocked(true);
      })
      .catch((err) => console.warn('[ProductDetailsPage] Could not restore product state:', err));
  }, [productId]);

  const handleFiles = (files) => {
    if (!files || files.length === 0) return;
    const newUrls = Array.from(files).filter((file) => file.type.startsWith('image/')).map((file) => URL.createObjectURL(file));
    setImages((prev) => [...prev, ...newUrls].slice(0, 3));
  };

  const onFileChange = (e) => handleFiles(e.target.files);
  const onDrop = (e) => { e.preventDefault(); setIsDragging(false); handleFiles(e.dataTransfer.files); };

  const addTag = (tag) => {
    const trimmed = tag.trim().replace(/,$/, '');
    if (trimmed && !selectedAudiences.includes(trimmed)) {
      setAudiences([...selectedAudiences, trimmed]);
    }
    setTagInput('');
  };

  const removeTag = (tagToRemove) => setAudiences(selectedAudiences.filter((t) => t !== tagToRemove));
  const removeImage = (idx) => setImages(prev => prev.filter((_, i) => i !== idx));

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(tagInput); }
    else if (e.key === 'Backspace' && !tagInput && selectedAudiences.length > 0) { removeTag(selectedAudiences[selectedAudiences.length - 1]); }
  };

  const canContinue = productName.trim() && description.trim() && platform && selectedAudiences.length > 0;

  const navToNext = async () => {
    if (!canContinue || isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (productId) {
        await updateProduct(productId, {
          name: productName,
          description,
          targetAudience: selectedAudiences.join(', '),
          platform,
          imageUrls: images,
        });
        setProductData({
          name: productName,
          description,
          targetAudience: selectedAudiences.join(', '),
          platform,
          imageUrl: images[0] || '',
          extraImages: images.slice(1),
        });
        navigate('/gender');
        return;
      }
      const data = await createProduct({
        name: productName,
        description,
        targetAudience: selectedAudiences.join(', '),
        platform,
        imageUrls: images,
      });
      setProductData({
        name: productName,
        description,
        targetAudience: selectedAudiences.join(', '),
        platform,
        imageUrl: images[0] || '',
        extraImages: images.slice(1),
      });
      setProductId(data.product.id);
      navigate('/gender');
    } catch (err) {
      setApiError(err.message || 'Failed to save product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <WorkflowLayout
      currentStep={1}
      stepName="Context"
      title={<>Design Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-purple-500 pr-2">Identity</span></>}
      subtitle="Craft the digital DNA of your production. Our AI translates these details into cinematic visual sequences."
      onStepClick={navigate}
    >
      <div className="relative pb-32">
        {isLocked && (
          <div className="flex items-center gap-6 mb-16 p-8 rounded-[2.5rem] bg-amber-50 border-2 border-amber-100 text-amber-700 max-w-5xl mx-auto backdrop-blur-md">
            <Lock size={24} className="shrink-0" strokeWidth={3} />
            <div>
              <p className="text-sm font-black uppercase tracking-widest">Workspace Read-Only</p>
              <p className="text-xs opacity-70 mt-1 font-bold">This production has reached final rendering. Details are preserved for record.</p>
            </div>
          </div>
        )}

        <div className={isLocked ? 'pointer-events-none opacity-60' : ''}>
          
          <FormSection label="Production Name" icon={Layout} description="Identify your campaign in the studio.">
            <div className="relative group">
              <input
                type="text"
                placeholder="Aura Smart Hub Pro"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="editorial-input text-xl"
              />
            </div>
          </FormSection>

          <FormSection label="The Storyboard" icon={Zap} description="Describe the problem, the solution, and the lifestyle.">
            <textarea
              rows={5}
              placeholder="Modern families struggle with noise. Aura balances your environment with 24/7 ambient intelligence..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="editorial-input leading-relaxed resize-none"
            />
          </FormSection>

          <FormSection label="Master Visuals" icon={Upload} description="Upload key assets for character training (Max 3).">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {images.map((src, idx) => (
                <motion.div 
                  key={idx} 
                  layout
                  className="relative group rounded-[2rem] overflow-hidden border-2 border-slate-50 aspect-square bg-slate-50 shadow-inner"
                >
                  <img src={src} alt="product" className="w-full h-full object-cover" />
                  <button 
                    onClick={() => removeImage(idx)}
                    className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 backdrop-blur-md shadow-xl flex items-center justify-center text-red-500 opacity-0 group-hover:opacity-100 transition-all hover:bg-white"
                  >
                    <X size={20} strokeWidth={3} />
                  </button>
                </motion.div>
              ))}
              {images.length < 3 && (
                <motion.div
                  onClick={() => fileRef.current?.click()}
                  className="rounded-[2rem] border-2 border-dashed border-slate-200 aspect-square flex flex-col items-center justify-center cursor-pointer transition-all hover:border-indigo-400 hover:bg-slate-50 text-slate-300 gap-4"
                >
                  <input ref={fileRef} type="file" multiple accept="image/*" className="hidden" onChange={onFileChange} />
                  <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center shadow-md">
                     <Plus size={32} strokeWidth={2} className="text-indigo-400" />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-[0.2em]">Add Asset</span>
                </motion.div>
              )}
            </div>
          </FormSection>

          <FormSection label="Campaign Audience" icon={Users} description="Who is the target of this cinematic narrative?">
            <div className="flex flex-col gap-10">
              <div className="flex flex-wrap gap-4 p-8 rounded-[2rem] bg-slate-50 border-2 border-transparent focus-within:border-indigo-100 focus-within:bg-white transition-all shadow-inner">
                {selectedAudiences.map(tag => (
                  <motion.div
                    key={tag}
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-[#1e1b4b] text-white text-[11px] font-black uppercase tracking-wider"
                  >
                    {tag}
                    <X size={14} className="cursor-pointer hover:text-red-400" onClick={() => removeTag(tag)} />
                  </motion.div>
                ))}
                <input
                  type="text"
                  placeholder="Type to search..."
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="bg-transparent outline-none flex-1 font-bold text-slate-800 placeholder:text-slate-300 min-w-[200px]"
                />
              </div>
              
              <div className="flex flex-wrap gap-3 justify-center">
                {AUDIENCES.filter(a => !selectedAudiences.includes(a)).map(tag => (
                  <button 
                    key={tag}
                    onClick={() => addTag(tag)}
                    className="px-6 py-2.5 rounded-full border-2 border-slate-100 text-slate-400 text-[10px] font-black uppercase tracking-widest hover:border-indigo-400 hover:text-indigo-500 hover:bg-white transition-all"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            </div>
          </FormSection>

          <FormSection label="Output Channel" icon={Layout} description="Target the correct rendering format.">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-10">
              {PLATFORMS.map(p => {
                const active = platform === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => setPlatform(p.id)}
                    className={`p-10 rounded-[3rem] border-4 text-left transition-all duration-500 flex items-start gap-8 ${active ? 'border-[#1e1b4b] bg-white shadow-2xl scale-105' : 'border-transparent bg-slate-50 opacity-40 hover:opacity-100'}`}
                  >
                    <div className={active ? 'scale-125 transition-transform' : ''}>{p.icon}</div>
                    <div className="flex flex-col gap-2">
                      <span className={`text-2xl font-black italic tracking-tighter ${active ? 'text-[#1e1b4b]' : 'text-slate-400'}`}>{p.label}</span>
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-tight leading-tight">{p.desc}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </FormSection>

        </div>

        {/* ── Action Bar ── */}
        <div className="mt-24 flex flex-col md:flex-row justify-between items-center gap-12">
           <button 
             onClick={() => navigate('/projects')}
             className="text-slate-400 hover:text-[#1e1b4b] transition-all font-black text-[12px] tracking-[0.4em] uppercase flex items-center gap-4"
           >
             <X size={18} strokeWidth={3} /> Terminate
           </button>

           <div className="flex flex-col items-end gap-4">
             {apiError && <p className="text-red-500 text-xs font-black uppercase">{apiError}</p>}
             <button
                disabled={!canContinue || isSubmitting || isLocked}
                onClick={navToNext}
                className="btn-expert text-xl px-16 py-6"
             >
                {isSubmitting ? 'Syncing...' : 'Begin Production'}
                <ChevronRight size={28} strokeWidth={3} />
             </button>
           </div>
        </div>
      </div>
    </WorkflowLayout>
  );
}
