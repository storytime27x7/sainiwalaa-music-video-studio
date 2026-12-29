export type PageId =
  | 'dashboard'
  | 'library'
  | 'mixer'
  | 'bundle'
  | 'studio'
  | 'shayari'
  | 'affiliate'
  | 'product-post'
  | 'projects'
  | 'templates'
  | 'instagram-templates'
  | 'hot-templates'
  | 'youtube'
  | 'instagram'
  | 'storage'
  | 'settings'
  | 'help'
  | 'privacy'
  | 'terms';

export type ProjectMode = 'music-video' | 'shayari-reel' | 'affiliate-reel';

export type CreatorUiMode = 'simple' | 'advanced';

export type AspectFormat = 'landscape' | 'shorts' | 'square';

export type EffectLevel = 'minimal' | 'professional' | 'cinematic';

export type VisualizerType =
  | 'equalizer'
  | 'waveform'
  | 'circular'
  | 'spectrum'
  | 'pulse'
  | 'rings';

export type LogoPlacement =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'center';

export type BackgroundMode = 'image' | 'gradient' | 'solid' | 'video';

export type BackgroundFit = 'cover' | 'contain' | 'fill';

export type TextPosition = 'top' | 'center' | 'bottom';

export type TextAnimation = 'none' | 'fade' | 'slide' | 'pulse';

export type StudioFontFamily =
  | 'Outfit'
  | 'Plus Jakarta Sans'
  | 'JetBrains Mono'
  | 'Georgia'
  | 'Noto Sans Devanagari';

export type ColorGradePreset =
  | 'none'
  | 'warm'
  | 'cool'
  | 'cinematic'
  | 'golden'
  | 'moody'
  | 'vibrant'
  | 'vintage'
  | 'dreamy'
  | 'royal-gold'
  | 'neon-night';

export const COLOR_GRADE_OPTIONS: Array<{ id: ColorGradePreset; label: string }> = [
  { id: 'none', label: 'Natural' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'vibrant', label: 'Vibrant' },
  { id: 'moody', label: 'Moody' },
  { id: 'warm', label: 'Warm' },
  { id: 'cool', label: 'Cool' },
  { id: 'vintage', label: 'Vintage' },
  { id: 'dreamy', label: 'Dreamy' },
  { id: 'royal-gold', label: 'Royal Gold' },
  { id: 'neon-night', label: 'Neon Night' },
  { id: 'golden', label: 'Golden Glow' },
];

export interface ColorPalettePreset {
  id: string;
  label: string;
  color1: string;
  color2: string;
  color3: string;
  accent: string;
}

export const COLOR_PALETTE_PRESETS: ColorPalettePreset[] = [
  { id: 'navy-amber', label: 'Navy Gold', color1: '#070B14', color2: '#1C1408', color3: '#2E1E09', accent: '#F59E0B' },
  { id: 'cyber-neon', label: 'Cyber Neon', color1: '#09061C', color2: '#1E0B4B', color3: '#4C1D95', accent: '#38BDF8' },
  { id: 'teal-orange', label: 'Teal Orange', color1: '#061B24', color2: '#0E3A47', color3: '#431D08', accent: '#FB923C' },
  { id: 'aurora', label: 'Aurora', color1: '#061A21', color2: '#231144', color3: '#4A1044', accent: '#2DD4BF' },
  { id: 'crimson-bass', label: 'Crimson', color1: '#0A0306', color2: '#2B070E', color3: '#4C0519', accent: '#F43F5E' },
  { id: 'dreamy-pastel', label: 'Pastel', color1: '#23142B', color2: '#3B1E3D', color3: '#4B2830', accent: '#F9A8D4' },
  { id: 'emerald-pulse', label: 'Emerald', color1: '#041410', color2: '#062C22', color3: '#0C4A2F', accent: '#34D399' },
  { id: 'tricolor', label: 'Tricolor', color1: '#2B1406', color2: '#0E172A', color3: '#05261A', accent: '#FB923C' },
  { id: 'royal-marwari', label: 'Marwari', color1: '#1E070D', color2: '#3A0B18', color3: '#2E1A08', accent: '#FBBF24' },
  { id: 'cosmic', label: 'Galaxy', color1: '#040512', color2: '#14123D', color3: '#2E1065', accent: '#A78BFA' },
];

export type ImageMotionType =
  | 'none'
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'pan-up'
  | 'pan-down'
  | 'ken-burns'
  | 'crossfade'
  | 'slide'
  | 'blur';

export type TemplateCategory =
  | 'All Templates'
  | 'Desh Bhakti / Patriotic'
  | 'Bhajan / Devotional'
  | 'Rajasthani Folk'
  | 'Hindi Songs'
  | 'Romantic'
  | 'Sad Songs'
  | 'Attitude'
  | 'Motivation'
  | 'Shayari'
  | 'Festival / Celebration'
  | 'Affiliate Product Promotion'
  | 'Business / Product Advertisement'
  | 'Minimal / Cinematic';

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  'All Templates',
  'Desh Bhakti / Patriotic',
  'Bhajan / Devotional',
  'Rajasthani Folk',
  'Hindi Songs',
  'Romantic',
  'Sad Songs',
  'Attitude',
  'Motivation',
  'Shayari',
  'Festival / Celebration',
  'Affiliate Product Promotion',
  'Business / Product Advertisement',
  'Minimal / Cinematic',
];

export type TemplateMotif =
  | 'none'
  | 'tricolor'
  | 'temple'
  | 'desert'
  | 'floral'
  | 'neon'
  | 'cinematic'
  | 'product'
  | 'shayari'
  | 'festival';

export type InstagramTemplateCategory =
  | 'All Instagram'
  | 'Trending 2026'
  | 'Cinematic'
  | 'Neon & Glow'
  | 'Luxury'
  | 'Devotional'
  | 'Desh Bhakti'
  | 'Rajasthani'
  | 'Hindi Songs'
  | 'Romantic'
  | 'Sad & Emotional'
  | 'Attitude'
  | 'Shayari'
  | 'Product Promotion';

export const INSTAGRAM_TEMPLATE_CATEGORIES: InstagramTemplateCategory[] = [
  'All Instagram',
  'Trending 2026',
  'Cinematic',
  'Neon & Glow',
  'Luxury',
  'Devotional',
  'Desh Bhakti',
  'Rajasthani',
  'Hindi Songs',
  'Romantic',
  'Sad & Emotional',
  'Attitude',
  'Shayari',
  'Product Promotion',
];

export type InstagramStyleId =
  | 'neon-cyber-pulse'
  | 'luxury-gold-motion'
  | 'cinematic-teal-orange'
  | 'aurora-dreams'
  | 'dark-red-bass'
  | 'glassmorphism-motion'
  | 'chrome-3d-motion'
  | 'retro-film-glow'
  | 'dreamy-pastel'
  | 'electric-green-energy'
  | 'cosmic-galaxy'
  | 'minimal-typography'
  | 'desh-bhakti-tricolor'
  | 'desh-bhakti-india-map'
  | 'desh-bhakti-rays'
  | 'desh-bhakti-soldier'
  | 'desh-bhakti-type'
  | 'bhajan-krishna-peacock'
  | 'bhajan-mahadev-silver'
  | 'bhajan-ram-diya'
  | 'bhajan-hanuman-energy'
  | 'bhajan-mata-rani'
  | 'bhajan-floral-peace'
  | 'rajasthani-marwari'
  | 'rajasthani-thar-sunset'
  | 'rajasthani-palace'
  | 'rajasthani-ghoomar'
  | 'rajasthani-bandhani'
  | 'rajasthani-dhol'
  | 'hindi-lyric-reveal'
  | 'hindi-romantic-rosegold'
  | 'hindi-rainy-blue'
  | 'hindi-friendship'
  | 'hindi-attitude-neon'
  | 'hindi-motivation'
  | 'shayari-elegant-hindi'
  | 'shayari-typewriter'
  | 'shayari-moonlight'
  | 'shayari-luxury-gold'
  | 'shayari-emotional'
  | 'promo-product-showcase'
  | 'promo-flash-drop';

export type RenderLayerId = 'effects' | 'visualizer' | 'text' | 'lyrics';

export type HotTemplateCategory =
  | 'All Hot Templates'
  | '2026 Recap'
  | 'Collage'
  | 'Story'
  | 'Instagram Story'
  | 'Instagram Post'
  | 'Minimalist'
  | 'Travel'
  | 'Travel Vlog'
  | 'Reel'
  | 'Fashion'
  | 'Poster'
  | 'Film'
  | 'Birthday'
  | 'Retro & Vintage'
  | 'Love & Romantic'
  | 'Wedding'
  | 'Beats & Music'
  | 'Memories'
  | 'Party'
  | 'AI Inspired'
  | 'Sale & Offers'
  | 'Business'
  | 'Product Advertisement'
  | 'Food'
  | 'Family'
  | 'Children'
  | 'Festival'
  | 'Christmas & New Year'
  | 'Halloween'
  | 'Graduation'
  | 'Magazine'
  | 'Social Media'
  | 'Thumbnails'
  | 'Aesthetic'
  | 'Funny'
  | 'Daily Vlog'
  | 'Desh Bhakti'
  | 'Bhajan'
  | 'Rajasthani Folk'
  | 'Hindi Songs'
  | 'Shayari'
  | 'Affiliate Product';

export const HOT_TEMPLATE_CATEGORIES: HotTemplateCategory[] = [
  'All Hot Templates',
  '2026 Recap',
  'Collage',
  'Story',
  'Instagram Story',
  'Instagram Post',
  'Minimalist',
  'Travel',
  'Travel Vlog',
  'Reel',
  'Fashion',
  'Poster',
  'Film',
  'Birthday',
  'Retro & Vintage',
  'Love & Romantic',
  'Wedding',
  'Beats & Music',
  'Memories',
  'Party',
  'AI Inspired',
  'Sale & Offers',
  'Business',
  'Product Advertisement',
  'Food',
  'Family',
  'Children',
  'Festival',
  'Christmas & New Year',
  'Halloween',
  'Graduation',
  'Magazine',
  'Social Media',
  'Thumbnails',
  'Aesthetic',
  'Funny',
  'Daily Vlog',
  'Desh Bhakti',
  'Bhajan',
  'Rajasthani Folk',
  'Hindi Songs',
  'Shayari',
  'Affiliate Product',
];

export type TextSlideAnimationId =
  | 'slide-left'
  | 'slide-right'
  | 'slide-up'
  | 'slide-down'
  | 'smooth-reveal'
  | 'typewriter'
  | 'word-by-word'
  | 'letter-by-letter'
  | 'kinetic'
  | 'flip-3d'
  | 'zoom-in'
  | 'zoom-out'
  | 'bounce'
  | 'mask-reveal'
  | 'split-text'
  | 'rotating'
  | 'floating'
  | 'glitch'
  | 'neon-reveal'
  | 'golden-shine'
  | 'liquid-reveal'
  | 'outline-to-fill'
  | 'motion-blur';

export type SlideTransitionId =
  | 'smooth-slide'
  | 'cube-3d'
  | 'spin'
  | 'zoom'
  | 'swipe-reveal'
  | 'film-burn'
  | 'light-leak'
  | 'flash'
  | 'glitch'
  | 'blur'
  | 'mask-reveal'
  | 'camera-push'
  | 'parallax'
  | 'split-screen'
  | 'shape-wipe'
  | 'motion-blur';

export type SlideLayoutPreset =
  | 'fashion-sale-poster'
  | 'new-collection'
  | 'travel-vlog'
  | 'travel-adventure'
  | 'pet-diary'
  | 'graffiti-vlog'
  | 'picnic-story'
  | 'summer-music'
  | 'minimalist-story'
  | 'memories-recap'
  | 'collage-grid-2'
  | 'collage-grid-3'
  | 'collage-grid-4'
  | 'film-strip'
  | 'polaroid-stack'
  | 'split-duotone'
  | 'magazine-cover'
  | 'birthday-frame'
  | 'wedding-gold'
  | 'retro-ticket'
  | 'neon-beats'
  | 'food-menu'
  | 'daily-diary'
  | 'ai-cyber-card'
  | 'festival-spark'
  | 'thumbnail-bold'
  | 'comic-funny';

export type SlideMediaMotion =
  | 'none'
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'rotate'
  | 'parallax'
  | 'ken-burns';

export interface SlideTextLayer {
  id: string;
  text: string;
  fontFamily: StudioFontFamily;
  fontSize: number; // scale 0.5 - 2.2
  color: string;
  accentColor: string;
  positionX: number; // 0 - 100 %
  positionY: number; // 0 - 100 %
  align: 'left' | 'center' | 'right';
  outline: boolean;
  shadow: boolean;
  opacity: number; // 0 - 1
  speed: number; // 0.3 - 2.5
  startTime: number; // seconds relative to slide
  endTime: number; // seconds relative to slide
  animation: TextSlideAnimationId;
  bold?: boolean;
  uppercase?: boolean;
}

export interface SlideItem {
  id: string;
  mediaType: 'image' | 'video' | 'placeholder';
  mediaKey: string | null;
  previewUrl: string | null;
  fileName: string | null;
  duration: number; // seconds
  motion: SlideMediaMotion;
  fit: BackgroundFit;
  cropX: number; // -50 to 50
  cropY: number; // -50 to 50
  rotation: number; // -45 to 45 deg
  transition: SlideTransitionId;
  transitionDuration: number; // 0.25 - 1.5s
  textLayers: SlideTextLayer[];
}

export interface SlideShowConfig {
  enabled: boolean;
  templateId: string | null;
  layoutPreset: SlideLayoutPreset;
  palette: [string, string, string];
  beatSync: boolean;
  bpmHint: number;
  badgeText?: string;
  stickerLabel?: string;
  locationLabel?: string;
  dateLabel?: string;
  frameStyle: 'clean' | 'polaroid' | 'film' | 'editorial' | 'neon' | 'gold' | 'tape' | 'ticket';
  slides: SlideItem[];
}

export interface HotSlideTemplate {
  id: string;
  name: string;
  description: string;
  categories: Array<Exclude<HotTemplateCategory, 'All Hot Templates'>>;
  layoutPreset: SlideLayoutPreset;
  format: AspectFormat;
  palette: [string, string, string];
  frameStyle: SlideShowConfig['frameStyle'];
  defaultTransition: SlideTransitionId;
  defaultTextAnimation: TextSlideAnimationId;
  badgeText?: string;
  stickerLabel?: string;
  locationLabel?: string;
  dateLabel?: string;
  bpmHint?: number;
  isHot?: boolean;
  defaultSlides: Array<{
    headline: string;
    subtitle: string;
    duration: number;
    motion: SlideMediaMotion;
    transition?: SlideTransitionId;
    textAnimation?: TextSlideAnimationId;
  }>;
}

export const MAX_SLIDE_ITEMS = 20;

export type EasingCurve =
  | 'linear'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'spring'
  | 'bounce';

export type BlendModeType =
  | 'source-over'
  | 'screen'
  | 'lighter'
  | 'overlay'
  | 'multiply'
  | 'soft-light';

export type StudioLayerKind =
  | 'background'
  | 'image'
  | 'video'
  | 'lighting'
  | 'particles'
  | 'effects'
  | 'visualizer'
  | 'text'
  | 'lyrics';

export interface StudioLayer {
  id: string;
  name: string;
  kind: StudioLayerKind;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0 - 1
  blendMode: BlendModeType;
  startTime: number; // seconds
  endTime: number; // seconds
  animationDuration: number; // seconds
  easing: EasingCurve;
  order: number;
  customText?: string;
}

export type HookCategoryStyle =
  | 'bhajan'
  | 'desh-bhakti'
  | 'rajasthani'
  | 'hindi-songs'
  | 'romantic'
  | 'sad'
  | 'attitude'
  | 'shayari'
  | 'product';

export interface HookEngineConfig {
  enabled: boolean;
  durationSec: number; // default 10
  markers: [number, number, number, number]; // default [2, 4, 7, 10]
  categoryStyle: HookCategoryStyle;
  hookHeadline: string;
  revealSubtitle: string;
  fontFamily: StudioFontFamily;
  fontSize: number; // scale 0.7 - 1.6
  textColor: string;
  accentColor: string;
  shadow: boolean;
  outline: boolean;
  intensity: number; // 0.2 - 1.5
  glowIntensity: number; // 0 - 1.5
  particleIntensity: number; // 0 - 1.5
  cameraIntensity: number; // 0 - 1.5
}

export interface AudioMeta {
  fileName: string;
  fileSize: number;
  mimeType: string;
  duration: number;
  sampleRate: number;
  channels: number;
  trimStart: number;
  trimEnd: number;
  volume: number;
  peaks: number[];
  songBoundaries?: number[]; // cumulative transition timestamps (seconds) for smart chunk splitting
  songLabels?: string[];
}

export interface LogoConfig {
  dataUrl: string | null;
  fileName: string | null;
  placement: LogoPlacement;
  size: number; // percentage of frame width (5 - 40)
  opacity: number; // 0 - 1
  margin: number; // px at 1080p scale
}

export interface WatermarkConfig {
  enabled: boolean;
  username: string;
  placement: LogoPlacement;
  opacity: number; // 0.1 - 1
  scale: number; // 0.6 - 1.6
}

export interface BackgroundConfig {
  mode: BackgroundMode;
  imageUrl: string | null;
  imageName: string | null;
  videoUrl: string | null;
  videoName: string | null;
  color1: string;
  color2: string;
  color3?: string;
  gradientAngle: number;
  fit: BackgroundFit;
  cropX: number; // -50 to 50
  cropY: number; // -50 to 50
  dimOverlay: number; // 0 - 0.85
}

export interface VisualizerConfig {
  enabled: boolean;
  type: VisualizerType;
  primaryColor: string;
  secondaryColor: string;
  sensitivity: number; // 0.5 - 2.5
  barCount: number; // 24 - 96
  positionY: number; // 15 - 88 (% of frame height)
  scale: number; // 0.5 - 1.8
}

export interface EffectsConfig {
  glow: boolean;
  particles: boolean;
  lightRays: boolean;
  musicBars: boolean;
  movingBg: boolean;
  smoothZoom: boolean;
  gradientAnimation: boolean;
  soundReactive: boolean;
  intensity: number; // 0.2 - 1.5
  effectLevel?: EffectLevel;
  // Advanced lighting, particles, image grading & motion (all optional for v1 backward compatibility)
  softGlow?: boolean;
  neonGlow?: boolean;
  goldenGlow?: boolean;
  bloom?: boolean;
  spotlight?: boolean;
  lensFlare?: boolean;
  volumetricLight?: boolean;
  bokeh?: boolean;
  lightLeaks?: boolean;
  dustParticles?: boolean;
  diyaGlow?: boolean;
  // Instagram 2026 visual FX & lighting controls
  rgbSplit?: boolean;
  rgbSplitIntensity?: number; // 0 - 1
  neonEdgeGlow?: boolean;
  anamorphicStreak?: boolean;
  smokeMist?: boolean;
  sparks?: boolean;
  fireflies?: boolean;
  embers?: boolean;
  filmGrain?: boolean;
  filmGrainIntensity?: number; // 0 - 1
  motionBlur?: boolean;
  motionBlurIntensity?: number; // 0 - 1
  glowIntensity?: number; // 0 - 1.5
  bloomIntensity?: number; // 0 - 1.5
  parallax3d?: boolean;
  parallaxIntensity?: number; // 0 - 1
  cameraShake?: boolean;
  cameraShakeIntensity?: number; // 0 - 1
  smoothTransitions?: boolean;
  particleColor?: string;
  particleDensity?: number; // 0.2 - 2.0
  lightAngle?: number; // 0 - 360 deg
  hueShift?: number; // -180 to 180 deg
  temperature?: number; // -100 to 100
  shadows?: number; // -100 to 100
  highlights?: number; // -100 to 100
  // 20 Advanced 2026 Effects (individually toggleable & adjustable)
  holographic3dText?: boolean;
  liquidChrome?: boolean;
  volumetricGodRays?: boolean;
  cinematicLightTrails?: boolean;
  depthParallax3d?: boolean;
  energyRingExplosion?: boolean;
  prismRainbowRefraction?: boolean;
  realisticSmokeEmbers?: boolean;
  dynamicCameraOrbit?: boolean;
  beatSyncedFlashZoom?: boolean;
  particleTypography?: boolean;
  filmBurnTransition?: boolean;
  motionTypographyMask?: boolean;
  multiLayerGlass?: boolean;
  goldenEnergyBurst?: boolean;
  rgbSplitReveal?: boolean;
  neonLightTunnel?: boolean;
  cinematicMaskReveal?: boolean;
  lensFlareImpact?: boolean;
  liquidLightTransition?: boolean;
  fx2026Intensity?: number; // 0.1 - 1.5
  vignette?: number; // 0 - 0.9
  brightness?: number; // 0.5 - 1.6
  contrast?: number; // 0.6 - 1.6
  saturation?: number; // 0 - 2.0
  blur?: number; // 0 - 12 px
  colorGrade?: ColorGradePreset;
  fxColor?: string;
  fxSpeed?: number; // 0.3 - 2.5
  fxOpacity?: number; // 0.1 - 1.0
  imageMotion?: ImageMotionType;
  motionDuration?: number; // seconds per cycle (4 - 30)
}

export interface TextOverlayConfig {
  title: string;
  artist: string;
  album: string;
  subtitle: string;
  customText: string;
  fontFamily: StudioFontFamily;
  color: string;
  accentColor: string;
  size: number; // scale 0.6 - 1.8
  position: TextPosition;
  animation: TextAnimation;
}

export interface CaptionCue {
  id: string;
  startTime: number; // seconds relative to trimmed timeline
  endTime: number;
  text: string;
}

export type ShayariAnimation =
  | 'fade'
  | 'slide-up'
  | 'typewriter'
  | 'blur-in'
  | 'zoom-fade';

export interface ShayariSlide {
  id: string;
  text: string;
  author?: string;
  startTime: number;
  endTime: number;
  animation: ShayariAnimation;
  fontFamily: StudioFontFamily;
  fontSize: number; // scale 0.7 - 1.8
  fontWeight: 400 | 500 | 600 | 700;
  color: string;
  accentColor: string;
  align: 'left' | 'center' | 'right';
  shadow: boolean;
  stroke: boolean;
  gradientText: boolean;
  panelEnabled: boolean;
  panelOpacity: number; // 0.15 - 0.9
}

export interface ShayariReelConfig {
  slides: ShayariSlide[];
  defaultFontFamily: StudioFontFamily;
  defaultColor: string;
  defaultAccentColor: string;
  defaultAnimation: ShayariAnimation;
  showSafeZoneGuides: boolean;
  authorTag: string;
}

export type ProductSlideMotion =
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'slide'
  | 'crossfade'
  | '3d-zoom'
  | 'float'
  | 'parallax'
  | 'rotate-3d'
  | 'reveal-mask'
  | 'camera-push';

export type AffiliateTemplateId =
  | 'aff-luxury-showcase'
  | 'aff-flash-sale'
  | 'aff-electronics-hud'
  | 'aff-fashion-editorial'
  | 'aff-beauty-skincare'
  | 'aff-home-kitchen'
  | 'aff-food-snacks'
  | 'aff-fitness-sports'
  | 'aff-watches-accessories'
  | 'aff-kids-toys'
  | 'aff-automotive'
  | 'aff-travel-essentials'
  | 'aff-indian-ethnic'
  | 'aff-minimal-clean'
  | 'aff-multi-collection';

export type AffiliateIconCategory =
  | 'Electronics'
  | 'Fashion'
  | 'Beauty'
  | 'Home'
  | 'Food'
  | 'Fitness'
  | 'Automotive'
  | 'Travel'
  | 'Baby Products'
  | 'Jewellery'
  | 'General Shopping';

export type AffiliateFeatureAnimation = 'fade' | 'pop' | 'slide' | 'pulse';

export interface AffiliateFeatureItem {
  id: string;
  label: string;
  iconKey: string;
  color: string;
  size: number; // 0.7 - 1.4
  animation: AffiliateFeatureAnimation;
  enabled: boolean;
}

export type AffiliateSceneType = 'intro' | 'showcase' | 'features' | 'price' | 'cta';

export interface AffiliateSceneItem {
  id: string;
  type: AffiliateSceneType;
  label: string;
  duration: number; // seconds
  transition: SlideTransitionId;
  textAnimation: TextSlideAnimationId;
}

export type AffiliateBgMode = 'template' | 'gradient' | 'solid';

export interface AffiliateEffectsConfig {
  intensity: number; // 0.2 - 1.5
  effectLevel?: EffectLevel;
  spotlight: boolean;
  zoom3d: boolean;
  floatMotion: boolean;
  parallax: boolean;
  studioShadow: boolean;
  glassReflection: boolean;
  neonEdge: boolean;
  goldenSweep: boolean;
  volumetricRays: boolean;
  particleBurst: boolean;
  liquidBg: boolean;
  revealMask: boolean;
  cameraPush: boolean;
  glowBloom: boolean;
  featureIconReveal: boolean;
  collageTransition: boolean;
  bgMode: AffiliateBgMode;
  bgColor1: string;
  bgColor2: string;
}

export type AffiliatePriceAnimation = 'none' | 'pop' | 'slide' | 'glow';
export type AffiliateDiscountAnimation = 'none' | 'pulse' | 'shake' | 'bounce';
export type AffiliateFeaturePlacement = 'under-photo' | 'overlay-chips' | 'vertical-list';

export interface AffiliateBusinessTemplate {
  id: AffiliateTemplateId;
  name: string;
  shortTag: string;
  category: AffiliateIconCategory;
  description: string;
  layoutKind: AffiliateTemplateId;
  palette: [string, string, string]; // [bgPrimary, bgSecondary, accent]
  badgeColor: string;
  accentColor: string;
  textColor: string;
  fontFamily: StudioFontFamily;
  defaultMotion: ProductSlideMotion;
  defaultTransition: SlideTransitionId;
  defaultPriceAnimation: AffiliatePriceAnimation;
  defaultDiscountAnimation: AffiliateDiscountAnimation;
  defaultCtaAnimation: 'pulse' | 'slide' | 'glow';
  defaultCtaText: string;
  defaultOfferText: string;
  defaultFeaturePlacement: AffiliateFeaturePlacement;
  defaultDurationPreset: 10 | 15 | 20 | 30;
  defaultEffects: AffiliateEffectsConfig;
  defaultFeatures: Array<{ label: string; iconKey: string }>;
  recommendedEffectLevel?: EffectLevel;
  compositionStyle?: string;
  logoPlacement?: LogoPlacement;
  defaultHookStyle?: AffiliateHookStyle;
}

export interface AffiliateProductPhoto {
  id: string;
  fileName: string;
  mediaKey: string | null;
  previewUrl: string | null;
  duration: number; // seconds
  motion: ProductSlideMotion;
  fit?: BackgroundFit;
  cropX?: number; // -50 to 50
  cropY?: number; // -50 to 50
  rotation?: number; // -15 to 15 deg
  transition?: SlideTransitionId;
}

export interface AffiliateReelConfig {
  photos: AffiliateProductPhoto[];
  productName: string;
  price: string;
  mrp: string;
  discountBadge: string;
  offerText: string;
  ctaText: string; // e.g. COMMENT FOR ORDER
  ctaEnabled: boolean;
  ctaKeywords: string[]; // e.g. ['YES', 'PP', 'ORDER', 'LINK']
  ctaAnimation: 'pulse' | 'slide' | 'glow';
  title: string;
  caption: string;
  tags: string;
  hashtags: string;
  affiliateLink: string;
  includeDisclosure: boolean;
  disclosureText: string;
  showSafeZoneGuides: boolean;
  badgeColor: string;
  accentColor: string;
  // Optional Business Template upgrade fields (backward-compatible)
  templateId?: AffiliateTemplateId;
  brandName?: string;
  featureIconCategory?: AffiliateIconCategory;
  featurePlacement?: AffiliateFeaturePlacement;
  features?: AffiliateFeatureItem[];
  scenes?: AffiliateSceneItem[];
  totalDurationPreset?: 10 | 15 | 20 | 30 | 60 | 90 | 100 | 150;
  durationMode?: '90' | '150' | 'match-audio' | 'custom';
  customDurationSec?: number;
  beatSync?: boolean;
  bpmHint?: number;
  effects?: AffiliateEffectsConfig;
  effectLevel?: EffectLevel;
  priceAnimation?: AffiliatePriceAnimation;
  discountAnimation?: AffiliateDiscountAnimation;
  hookStyle?: AffiliateHookStyle;
  brandWebsite?: string;
  brandPrimaryColor?: string;
  brandAccentColor?: string;
  aiFeaturesNotes?: string;
  aiCategory?: string;
}

export type AffiliateHookStyle =
  | 'product-reveal'
  | 'price-reveal'
  | 'feature-reveal'
  | 'editorial-split'
  | 'warm-showcase';

export type ExportLifecycleStatus =
  | 'idle'
  | 'exporting'
  | 'ready'
  | 'download-started'
  | 'failed'
  | 'recovery';

export type ExportPresetId =
  | 'low-mem-480p'
  | 'recommended-720p'
  | 'hq-1080p'
  | 'long-1080p';

export type ExportErrorKind =
  | 'insufficient-memory'
  | 'unsupported-format'
  | 'audio-decode'
  | 'video-encode'
  | 'segment-merge'
  | 'unknown';

export interface ExportSegmentResult {
  index: number; // 0-based
  total: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  blob: Blob;
  url: string;
  fileName: string;
  sizeBytes: number;
  engine: 'webcodecs' | 'ffmpeg-wasm';
}

export interface ProjectExportSettings {
  resolution: ExportResolution;
  quality: 'small' | 'balanced' | 'high';
  presetId?: ExportPresetId;
  segmentDurationSec?: number;
  targetVideoKbps?: number;
  ffmpegPreset?: 'ultrafast' | 'superfast' | 'veryfast';
  useWorker?: boolean;
}

export type TrackId =
  | 'audio'
  | 'bgMusic'
  | 'sfx'
  | 'background'
  | 'logo'
  | 'text'
  | 'lyrics'
  | 'visualizer'
  | 'cartoon'
  | 'effects';

export interface BgMusicConfig {
  enabled: boolean;
  fileName: string;
  artist?: string;
  fileSize: number;
  mimeType: string;
  duration: number;
  trimStart: number;
  trimEnd: number;
  volume: number; // 0 - 1.5
  muted: boolean;
  loop: boolean;
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  source?: 'upload' | 'library' | 'builtin';
  librarySongId?: string;
  libraryMediaKey?: string;
  builtInTrackId?: string;
  /** Safe /music/... static path reference (never duplicates MP3 bytes in IndexedDB). */
  builtInFilePath?: string;
}

export interface SfxConfig {
  enabled: boolean;
  fileName: string;
  fileSize: number;
  mimeType: string;
  duration: number;
  volume: number; // 0 - 1.5
  muted: boolean;
  startTime: number; // placement offset in seconds
}

export type CartoonDanceStyleId =
  | 'cartoon-dancer'
  | 'cute-character'
  | 'animated-mascot'
  | 'music-beat-dance'
  | 'celebration-dance'
  | 'funny-dance'
  | 'festival-dance'
  | 'royal-folk-dance';

export type CartoonDancePlacementPreset = 'left' | 'center' | 'right';

export type CartoonPromoMotionId =
  | 'dance'
  | 'walk-across'
  | 'jump-celebrate'
  | 'wave'
  | 'point-subscribe'
  | 'react-social'
  | 'ring-bell';

export type CartoonPromoOverlayId =
  | 'none'
  | 'like'
  | 'share'
  | 'comment'
  | 'subscribe'
  | 'bell'
  | 'channel-badge';

export type CartoonExpressionId = 'happy' | 'excited' | 'wink' | 'cool';

export interface CartoonDanceConfig {
  enabled: boolean;
  style: CartoonDanceStyleId;
  size: number; // 0.4 - 1.8
  positionX: number; // 10 - 90 (% of frame width)
  positionY: number; // 20 - 90 (% of frame height)
  placement: CartoonDancePlacementPreset;
  opacity: number; // 0.1 - 1.0
  startTime: number; // seconds
  endTime: number | null; // null = full video duration
  beatSync: boolean;
  motion?: CartoonPromoMotionId;
  promoOverlay?: CartoonPromoOverlayId;
  expression?: CartoonExpressionId;
  channelLabel?: string;
}

export type VideoEffectPresetId =
  | 'cinematic-glow'
  | 'beat-flash'
  | 'smooth-zoom'
  | 'slow-motion'
  | 'light-particles'
  | 'sparkle'
  | 'color-pulse'
  | 'music-equalizer'
  | 'audio-waveform'
  | 'royal-golden-light'
  | 'festival-celebration'
  | 'cartoon-pop';

export type VideoEffectIntensity = 'low' | 'medium' | 'high';

export interface VideoEffectPresetsConfig {
  activePresets: VideoEffectPresetId[];
  intensity: VideoEffectIntensity;
}

export interface TimelineTrack {
  id: TrackId;
  label: string;
  enabled: boolean;
  startTime: number;
  endTime: number;
  color: string;
}

export interface VideoTemplate {
  id: string;
  name: string;
  category: 'STATIC' | 'ANIMATED';
  templateCategory?: TemplateCategory;
  recommendedUse?: string;
  platforms?: Array<'youtube' | 'instagram'>;
  aspectHint?: AspectFormat;
  themeColors?: [string, string, string];
  motif?: TemplateMotif;
  description: string;
  previewImage: string;
  visualizer: VisualizerConfig;
  effects: EffectsConfig;
  background: Partial<BackgroundConfig>;
  textStyle: Partial<TextOverlayConfig>;
  instagramStyleId?: InstagramStyleId;
  recommendedEffectLevel?: EffectLevel;
}

export interface InstagramReelTemplate extends VideoTemplate {
  instagramStyleId: InstagramStyleId;
  igCategories: Array<Exclude<InstagramTemplateCategory, 'All Instagram'>>;
  animationStyle: string;
  colorPalette: [string, string, string];
  isTrending2026?: boolean;
  defaultDurationSec?: 15 | 30 | 60;
  sampleHindiText?: string;
  sampleEnglishText?: string;
}

export interface StudioProject {
  id: string;
  schemaVersion?: number;
  mode?: ProjectMode;
  name: string;
  createdAt: string;
  updatedAt: string;
  format: AspectFormat;
  fps: 24 | 30;
  activeTemplateId: string | null;
  instagramStyleId?: InstagramStyleId | null;
  showSafeZoneGuides?: boolean;
  coverFrameSec?: number;
  layerOrder?: RenderLayerId[];
  layers?: StudioLayer[];
  hookConfig?: HookEngineConfig;
  audioMeta: AudioMeta | null;
  mainAudioMuted?: boolean;
  bgMusicConfig?: BgMusicConfig | null;
  sfxConfig?: SfxConfig | null;
  cartoonDanceConfig?: CartoonDanceConfig;
  videoEffectPresets?: VideoEffectPresetsConfig;
  logo: LogoConfig;
  watermark?: WatermarkConfig;
  background: BackgroundConfig;
  visualizer: VisualizerConfig;
  effects: EffectsConfig;
  textOverlay: TextOverlayConfig;
  captions: CaptionCue[];
  tracks: TimelineTrack[];
  shayariConfig?: ShayariReelConfig;
  affiliateConfig?: AffiliateReelConfig;
  slideShowConfig?: SlideShowConfig;
  shortFormDurationSec?: ShortFormDurationPreset;
  exportSettings?: ProjectExportSettings;
  aiMetadata?: AiMetadataDraft;
}

export type ShortFormDurationPreset = 15 | 30 | 60 | 90 | 100;

export interface StudioSettings {
  defaultFormat: AspectFormat;
  defaultFps: 24 | 30;
  lowMemoryMode: boolean;
  autoSaveLocal: boolean;
  googleClientId: string;
  creatorUiMode?: CreatorUiMode;
  defaultUsername?: string;
  instagramBackendUrl?: string;
  aiBackendUrl?: string;
  aiDailyLimit?: number;
  favoriteInstagramTemplateIds?: string[];
  favoriteHotTemplateIds?: string[];
}

export type ExportResolution = '480p' | '720p' | '1080p';

export type ExportQuality = 'small' | 'balanced' | 'high' | 'standard';

export type ExportStage =
  | 'idle'
  | 'preparing-audio'
  | 'preparing-visuals'
  | 'rendering-video'
  | 'encoding-mp4'
  | 'merging-segments'
  | 'finalizing'
  | 'ready'
  | 'error'
  | 'cancelled';

export interface ExportProgress {
  phase: ExportStage;
  percent: number;
  message: string;
  elapsedSeconds: number;
  currentFrame?: number;
  totalFrames?: number;
  currentSegment?: number; // 1-based for display
  totalSegments?: number;
  segmentPercent?: number;
  segmentStartSec?: number;
  segmentEndSec?: number;
  failedSegmentIndex?: number; // 0-based when a specific segment failed
  errorKind?: ExportErrorKind;
  estimatedSecondsRemaining?: number | null;
}

export interface ExportTimingBreakdown {
  engine: 'webcodecs' | 'ffmpeg-wasm';
  hardwareAccelerated: boolean;
  audioProcessingMs: number;
  frameRenderMs: number;
  videoEncodeMs: number;
  finalizeMs: number;
  mergeMs?: number;
  totalExportMs: number;
  effectiveFps: number;
  outputBitrateKbps?: number;
  usedWorker?: boolean;
}

export type ExportMergeStrategy =
  | 'single-segment'
  | 'browser-ffmpeg-copy'
  | 'segmented-desktop-merge';

export interface ExportedVideoResult {
  blob: Blob;
  url: string;
  fileName: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
  sizeBytes: number;
  codecValidated: boolean;
  renderTimeSeconds: number;
  timing?: ExportTimingBreakdown;
  segments?: ExportSegmentResult[];
  mergedSingleFile?: boolean;
  mergeStrategy?: ExportMergeStrategy;
  mergeFallbackReason?: string;
  concatListText?: string;
  desktopMergeCommand?: string;
  peakEstimatedRamBytes?: number;
  totalSegments?: number;
}

export type JobStatus = 'running' | 'completed' | 'failed' | 'cancelled' | 'interrupted';

export interface RenderJobRecord {
  jobId: string;
  type: 'render' | 'youtube-upload' | 'instagram-publish';
  projectId: string;
  projectName: string;
  status: JobStatus;
  percent: number;
  message: string;
  startedAt: number;
  updatedAt: number;
  igContainerId?: string;
  resumableRef?: string;
}

export type SaveStateStatus = 'idle' | 'saving' | 'saved' | 'failed' | 'quota-exceeded';

export interface YouTubeAuthState {
  accessToken: string | null;
  expiresAt: number | null;
  channelTitle: string | null;
  channelId: string | null;
  scope?: string;
  authorizedAt?: number;
}

export interface YouTubeUploadHistoryItem {
  id: string;
  title: string;
  videoId: string;
  videoUrl: string;
  channelTitle?: string | null;
  channelId?: string | null;
  privacyStatus: 'private' | 'unlisted' | 'public';
  categoryId: string;
  language?: string;
  madeForKids: boolean;
  captionUploaded?: boolean;
  fileName: string;
  fileSize: number;
  uploadedAt: string;
}

export interface InstagramAccountState {
  connected: boolean;
  username: string | null;
  igUserId: string | null;
  accountType: 'BUSINESS' | 'CREATOR' | null;
  manualUsernameFallback: string;
  connectedAt?: string;
  backendConfigured: boolean;
}

export type AiMusicGenre =
  | 'Bhajan'
  | 'Devotional'
  | 'Desh Bhakti'
  | 'Rajasthani Songs'
  | 'Hindi Songs'
  | 'Shayari'
  | 'Folk'
  | 'Romantic'
  | 'Sad / Emotional'
  | 'Pop / Independent'
  | 'Instrumental'
  | 'Other';

export type AiMusicLanguage = 'hi' | 'en' | 'raj' | 'hi-en' | 'pa' | 'other';

export interface AudioProfileSummary {
  durationSec: number;
  estimatedBpm: number | null;
  energyLevel: 'low' | 'medium' | 'high';
  peakRms: number;
  avgRms: number;
  dynamicRange: 'calm' | 'moderate' | 'punchy';
}

export interface AiEditingPlan {
  templateId: string;
  templateName: string;
  colorGrade: ColorGradePreset;
  imageMotion: ImageMotionType;
  visualizerType: VisualizerType;
  textAnimation: TextAnimation;
  headlineTitle: string;
  subtitleText: string;
  ctaText: string;
  hookEnabled: boolean;
  cartoonEnabled: boolean;
  cartoonStyle: CartoonDanceStyleId;
  cartoonMotion: CartoonPromoMotionId;
  cartoonExpression: CartoonExpressionId;
  cartoonOverlay: CartoonPromoOverlayId;
  cartoonPlacement: CartoonDancePlacementPreset;
  videoEffectPresets: VideoEffectPresetId[];
  videoEffectIntensity: VideoEffectIntensity;
  mood: string;
  energyLevel: 'low' | 'medium' | 'high';
  estimatedBpm: number | null;
  reasoning: string;
  timingNotes: string;
}

export interface AiSeoSource {
  url: string;
  title?: string;
}

export interface AiSeoResearchResult {
  query: string;
  verifiedSignals: string[];
  relatedQueries: string[];
  recommendedKeywords: string[];
  relevantHashtags: string[];
  generalSeoRecommendations: string[];
  sources: AiSeoSource[];
  disclaimer: string;
  generatedAt: string;
  source: 'gemini-grounded' | 'local-fallback';
  model?: string;
}

export interface AiMetadataDraft {
  youtubeTitle: string;
  alternativeTitles?: string[];
  youtubeDescription: string;
  youtubeTagsInput: string;
  hashtagsInput: string;
  thumbnailText: string;
  ctaText?: string;
  instagramCaption: string;
  suggestedCategoryId: string;
  detectedLanguage: AiMusicLanguage;
  detectedGenre: AiMusicGenre;
  mood?: string;
  lyricsConfidence?: 'provided' | 'transcribed' | 'unavailable';
  uncertainties: string[];
  editingPlan?: AiEditingPlan;
  seoResearch?: AiSeoResearchResult;
  audioProfile?: AudioProfileSummary;
  source: 'gemini-backend' | 'openai-backend' | 'local-analyzer';
  model?: string;
  estimatedCostUsd?: number;
  generatedAt: string;
  approved: boolean;
  approvedAt?: string;
}

export interface AiUsageBudget {
  dailyLimit: number;
  usedToday: number;
  dateKey: string;
  totalEstimatedCostUsd: number;
}

export type SongCategory = 'Desh Bhakti' | 'Bhajan' | 'Love' | 'Other Music';

export const SONG_CATEGORIES: SongCategory[] = [
  'Desh Bhakti',
  'Bhajan',
  'Love',
  'Other Music',
];

export const MAX_LIBRARY_SONGS = 5;
export const MAX_BUNDLE_SONGS = 100; // Dynamic variable-length bundles (1, 10, 20, 50+ songs subject to device RAM/storage)
export const MAX_AFFILIATE_PHOTOS = 10;

export interface LibrarySong {
  id: string;
  name: string;
  singer: string;
  category: SongCategory;
  duration: number;
  fileSize: number;
  fileName: string;
  mimeType: string;
  fingerprint: string;
  uploadedAt: string;
  mediaKey: string;
}

export type MixTrackRole =
  | 'main'
  | 'background'
  | 'instrumental'
  | 'ambient'
  | 'intro'
  | 'outro'
  | 'voiceover';

export type AudioOwnershipType =
  | 'original'
  | 'user-recording'
  | 'licensed'
  | 'royalty-free'
  | 'unverified';

export interface AudioMixTrack {
  id: string;
  role: MixTrackRole;
  label: string;
  fileName: string | null;
  fileSize: number;
  duration: number;
  volume: number;
  muted: boolean;
  startTime: number;
  endTime: number;
  trimStart: number;
  trimEnd: number;
  fadeIn: number;
  fadeOut: number;
  loop: boolean;
  ownershipType: AudioOwnershipType;
  licenseNote: string;
  mediaKey: string | null;
}

export interface BundleTrackItem {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  duration: number;
  trimStart: number;
  trimEnd: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  fingerprint: string;
  file: File;
}

export interface MusicBundleConfig {
  name: string;
  category: SongCategory;
  description: string;
  coverImageUrl: string | null;
  coverFileName: string | null;
  crossfadeSeconds: number;
  bgInstrumentalVolume: number;
}

export const FORMAT_SPECS: Record<
  AspectFormat,
  {
    label: string;
    width: number;
    height: number;
    lowMemWidth: number;
    lowMemHeight: number;
    sdWidth: number;
    sdHeight: number;
    ratioLabel: string;
  }
> = {
  landscape: {
    label: 'YouTube Landscape',
    width: 1920,
    height: 1080,
    lowMemWidth: 1280,
    lowMemHeight: 720,
    sdWidth: 854,
    sdHeight: 480,
    ratioLabel: '16:9',
  },
  shorts: {
    label: 'YouTube Shorts / Reels',
    width: 1080,
    height: 1920,
    lowMemWidth: 720,
    lowMemHeight: 1280,
    sdWidth: 480,
    sdHeight: 854,
    ratioLabel: '9:16',
  },
  square: {
    label: 'Square',
    width: 1080,
    height: 1080,
    lowMemWidth: 720,
    lowMemHeight: 720,
    sdWidth: 480,
    sdHeight: 480,
    ratioLabel: '1:1',
  },
};
