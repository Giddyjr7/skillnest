import { OFFICIAL_CATEGORIES } from './categories';
import type { AppIconName } from '../components/AppIcon';

export interface PortfolioPreviewItem {
  id: string;
  type: 'image' | 'video';
  icon: AppIconName;
  duration?: string;
}

export interface TalentProfile {
  id: string;
  name: string;
  initial: string;
  isVerified: boolean;
  role: string;
  category: string;
  location: string;
  status: 'available' | 'busy' | 'away';
  tags: string[];
  skills: string[];
  rating: number;
  reviews: number;
  price: number;
  about: string;
  completion: number;
  kycStatus?: string;
}

/**
 * CATEGORIES — the 15 official categories with mock pro-counts for display.
 * Labels are sourced from OFFICIAL_CATEGORIES (single source of truth).
 */
const CATEGORY_COUNTS: Record<string, string> = {
  'Videography': '640 pros',
  'Video Editing': '870 pros',
  'Photo Editing': '760 pros',
  'Graphic Design': '2,410 pros',
  'Web Design': '1,240 pros',
  'Software Development': '3,180 pros',
  'Script Writing': '320 pros',
  'Copywriting': '980 pros',
  'UGC Creation': '510 pros',
  'Animation': '540 pros',
  'Voice Over': '290 pros',
  'Social Media Management': '1,150 pros',
  'Digital Marketing': '1,090 pros',
  'Virtual Assistance': '820 pros',
  'Other Digital Skills': '430 pros',
};

export const CATEGORIES = OFFICIAL_CATEGORIES.map((c, i) => ({
  id: String(i + 1),
  title: c.label,
  icon: c.icon,
  count: CATEGORY_COUNTS[c.label] ?? '—',
}));

export const FEATURED_TALENT: TalentProfile[] = [
  {
    id: '1',
    name: 'Mira Vance',
    initial: 'M',
    isVerified: true,
    role: 'Brand Designer',
    category: 'Graphic Design',
    location: 'Lisbon, PT',
    status: 'available',
    tags: ['Brand Identity', 'Logo Design', 'Packaging'],
    skills: ['Brand Identity', 'Logo Design', 'Packaging', 'Art Direction'],
    rating: 4.9,
    reviews: 212,
    price: 85,
    about: 'I build identity systems for founders who care about longevity over trends. Twelve years in studios, now independent — every project starts with a written strategy, not a mood board.',
    completion: 99,
  },
  {
    id: '2',
    name: 'Devon Park',
    initial: 'D',
    isVerified: true,
    role: 'Front-end Engineer — React & Tailwind',
    category: 'Software Development',
    location: 'Seoul, KR',
    status: 'busy',
    tags: ['React', 'TypeScript', 'Performance'],
    skills: ['React', 'TypeScript', 'Performance', 'CMS Integration'],
    rating: 5.0,
    reviews: 98,
    price: 110,
    about: 'Marketing sites and product surfaces that load fast and stay maintainable.',
    completion: 100,
  },
  {
    id: '3',
    name: 'Priya Nair',
    initial: 'P',
    isVerified: true,
    role: 'Product Designer — SaaS & Dashboards',
    category: 'Web Design',
    location: 'Bengaluru, IN',
    status: 'away',
    tags: ['Figma', 'Design Systems', 'Research'],
    skills: ['Figma', 'Design Systems', 'Research', 'Packaging'],
    rating: 4.9,
    reviews: 131,
    price: 95,
    about: 'Dense interfaces made calm. I specialise in data-heavy products.',
    completion: 98,
  },
  {
    id: '4',
    name: 'Kaito Tanaka',
    initial: 'K',
    isVerified: false,
    kycStatus: 'pending_review',
    role: '3D Animator & Motion Designer',
    category: 'Animation',
    location: 'Tokyo, JP',
    status: 'available',
    tags: ['Blender', 'Cinema 4D', 'Unreal Engine'],
    skills: ['Blender', 'Cinema 4D', 'Unreal Engine'],
    rating: 0,
    reviews: 0,
    price: 90,
    about: 'Recent onboarding applicant — submitted portfolio and passport ID verification for review.',
    completion: 0,
  },
  {
    id: '5',
    name: 'Elena Costa',
    initial: 'E',
    isVerified: true,
    role: 'Brand Identity Designer',
    category: 'Graphic Design',
    location: 'Porto, PT',
    status: 'available',
    tags: ['Brand Identity', 'Packaging', 'Art Direction'],
    skills: ['Brand Identity', 'Packaging', 'Art Direction', 'Logo Design'],
    rating: 4.9,
    reviews: 84,
    price: 78,
    about: 'Thoughtful identity systems and packaging for independent food and beverage brands.',
    completion: 98,
  },
  {
    id: '6',
    name: 'Noah Kim',
    initial: 'N',
    isVerified: true,
    role: 'Web Designer',
    category: 'Web Design',
    location: 'Vancouver, CA',
    status: 'available',
    tags: ['Figma', 'Web Design', 'Design Systems'],
    skills: ['Figma', 'Web Design', 'Design Systems', 'Prototyping'],
    rating: 4.8,
    reviews: 67,
    price: 88,
    about: 'Conversion-focused websites and scalable design systems for growing teams.',
    completion: 97,
  },
  {
    id: '7',
    name: 'Amara Okafor',
    initial: 'A',
    isVerified: true,
    role: 'Software Developer — React',
    category: 'Software Development',
    location: 'Lagos, NG',
    status: 'available',
    tags: ['React', 'TypeScript', 'CMS Integration'],
    skills: ['React', 'TypeScript', 'CMS Integration', 'Performance'],
    rating: 4.9,
    reviews: 73,
    price: 92,
    about: 'Reliable React implementations with accessible interfaces and maintainable content systems.',
    completion: 99,
  },
  {
    id: '8',
    name: 'Leo Martin',
    initial: 'L',
    isVerified: true,
    role: 'Video Editor',
    category: 'Video Editing',
    location: 'Madrid, ES',
    status: 'available',
    tags: ['Product Video', 'Premiere Pro', 'Color Grading'],
    skills: ['Product Video', 'Premiere Pro', 'Color Grading', 'Motion Graphics'],
    rating: 4.8,
    reviews: 59,
    price: 72,
    about: 'Polished product films and launch edits, from story cut through final color.',
    completion: 96,
  },
];

export const PORTFOLIO_ITEMS: PortfolioPreviewItem[] = [
  { id: '1', type: 'image', icon: 'image-outline' },
  { id: '2', type: 'video', icon: 'film-outline', duration: '0:42' },
  { id: '3', type: 'image', icon: 'image-outline' },
  { id: '4', type: 'image', icon: 'image-outline' },
  { id: '5', type: 'image', icon: 'image-outline' },
  { id: '6', type: 'video', icon: 'film-outline', duration: '1:05' },
];

export const REVIEWS = [
  { id: '1', who: 'Hannah Lloyd', stars: '★★★★★', text: 'Mira reframed our whole positioning before touching a logo.' },
  { id: '2', who: 'Marcus Reid', stars: '★★★★★', text: 'Clear milestones, zero chasing. Delivered a day early.' },
];
