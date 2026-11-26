import {
  ShieldCheck,
  HeartHandshake,
  Compass,
  Flame,
  BookOpen,
  Cpu,
  Scale,
  ShoppingBag,
  Briefcase,
  Siren,
  Camera,
  Trophy,
  Target,
  Award,
  Swords,
  Crown,
} from 'lucide-react';

export const ICON_MAP = {
  'shield-check': ShieldCheck,
  'heart-handshake': HeartHandshake,
  compass: Compass,
  flame: Flame,
  'book-open': BookOpen,
  cpu: Cpu,
  scale: Scale,
  'shopping-bag': ShoppingBag,
  briefcase: Briefcase,
  siren: Siren,
  camera: Camera,
  trophy: Trophy,
  target: Target,
  award: Award,
  swords: Swords,
  crown: Crown,
};

export const ICON_OPTIONS = [
  { id: 'shield-check', label: 'Perisai Unit' },
  { id: 'heart-handshake', label: 'Ukhuwah & Kebajikan' },
  { id: 'compass', label: 'Kompas Pengakap' },
  { id: 'flame', label: 'Obor Semangat' },
  { id: 'book-open', label: 'Buku & Bahasa' },
  { id: 'cpu', label: 'STEM & Inovasi' },
  { id: 'scale', label: 'Integriti & Rukun' },
  { id: 'camera', label: 'Multimedia & Lensa' },
  { id: 'trophy', label: 'Piala Sukan' },
  { id: 'target', label: 'Sasaran & Memanah' },
  { id: 'award', label: 'Pingat Kecemerlangan' },
  { id: 'crown', label: 'Kepimpinan' },
];

export const COVER_PALETTES = [
  {
    id: 'emerald-gold',
    name: 'Zamrud & Emas (KRS)',
    spineColor: '#064e3b',
    accentColor: '#eab308',
    textColor: '#ffffff',
    bgGradient: 'linear-gradient(145deg, #065f46 0%, #064e3b 52%, #022c22 100%)',
  },
  {
    id: 'magenta-pearl',
    name: 'Marun Puteri (PPIM)',
    spineColor: '#831843',
    accentColor: '#f9a8d4',
    textColor: '#ffffff',
    bgGradient: 'linear-gradient(145deg, #9d174d 0%, #831843 55%, #500724 100%)',
  },
  {
    id: 'navy-gold',
    name: 'Biru Diraja (Pengakap)',
    spineColor: '#1e3a8a',
    accentColor: '#fbbf24',
    textColor: '#ffffff',
    bgGradient: 'linear-gradient(145deg, #1d4ed8 0%, #1e3a8a 55%, #172554 100%)',
  },
  {
    id: 'orange-charcoal',
    name: 'Jingga Pertahanan (KASPA)',
    spineColor: '#9a3412',
    accentColor: '#fed7aa',
    textColor: '#ffffff',
    bgGradient: 'linear-gradient(145deg, #c2410c 0%, #9a3412 55%, #431407 100%)',
  },
  {
    id: 'indigo-cyan',
    name: 'Indigo Sains (STEM)',
    spineColor: '#312e81',
    accentColor: '#38bdf8',
    textColor: '#ffffff',
    bgGradient: 'linear-gradient(145deg, #4338ca 0%, #312e81 55%, #1e1b4b 100%)',
  },
  {
    id: 'teal-amber',
    name: 'Nilam Klasik',
    spineColor: '#115e59',
    accentColor: '#fcd34d',
    textColor: '#ffffff',
    bgGradient: 'linear-gradient(145deg, #0f766e 0%, #115e59 55%, #042f2e 100%)',
  },
  {
    id: 'crimson-ivory',
    name: 'Merah Saga',
    spineColor: '#7f1d1d',
    accentColor: '#fde68a',
    textColor: '#ffffff',
    bgGradient: 'linear-gradient(145deg, #991b1b 0%, #7f1d1d 55%, #450a0a 100%)',
  },
  {
    id: 'slate-silver',
    name: 'Kelabu Korporat',
    spineColor: '#1e293b',
    accentColor: '#94a3b8',
    textColor: '#ffffff',
    bgGradient: 'linear-gradient(145deg, #334155 0%, #1e293b 55%, #0f172a 100%)',
  },
  {
    id: 'purple-gold',
    name: 'Ungu Diraja',
    spineColor: '#4c1d95',
    accentColor: '#fde047',
    textColor: '#ffffff',
    bgGradient: 'linear-gradient(145deg, #6d28d9 0%, #4c1d95 55%, #2e1065 100%)',
  },
  {
    id: 'ivory-heritage',
    name: 'Kertas Gading Rasmi',
    spineColor: '#5c2d0c',
    accentColor: '#b45309',
    textColor: '#1c1917',
    bgGradient: 'linear-gradient(145deg, #fefce8 0%, #f5efe2 60%, #e7dec8 100%)',
  },
];

export const LAYOUT_STYLES = [
  { id: 'klasik-emas', name: 'Klasik Rasmi', desc: 'Bingkai berganda dengan medalion tengah' },
  { id: 'kulit-keras', name: 'Kulit Keras Foil', desc: 'Jalur atas & bawah ala buku jilid emas' },
  { id: 'moden-editorial', name: 'Moden Editorial', desc: 'Tipografi berani dengan jalur sisi' },
  { id: 'minimalis', name: 'Minimalis Kemas', desc: 'Susun atur bersih berstruktur' },
];

export function resolveCoverStyle(cover) {
  const spine = cover?.spineColor || '#064e3b';
  const accent = cover?.accentColor || '#eab308';
  const textColor = cover?.textColor || '#ffffff';
  const bgGradient =
    cover?.customBgGradient ||
    `linear-gradient(145deg, ${spine}ee 0%, ${spine} 60%, #090d16 100%)`;

  return { spine, accent, textColor, bgGradient };
}

export function getBookIcon(iconName) {
  return ICON_MAP[iconName] || BookOpen;
}
