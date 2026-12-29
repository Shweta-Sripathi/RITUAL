import {
  Activity,
  Award,
  BookOpen,
  Brain,
  Briefcase,
  CheckCircle2,
  Clock,
  Code2,
  Coffee,
  Compass,
  Droplets,
  Dumbbell,
  Feather,
  Flame,
  Footprints,
  Heart,
  Layers,
  Leaf,
  Moon,
  Music,
  PenTool,
  Sparkles,
  Sun,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export const PREDEFINED_CATEGORIES = [
  'Health',
  'Fitness',
  'Learning',
  'Productivity',
  'Personal',
  'Mindfulness',
  'Finance',
  'Other',
] as const;

export const HABIT_ICON_MAP: Record<string, LucideIcon> = {
  target: Target,
  flame: Flame,
  'book-open': BookOpen,
  droplets: Droplets,
  dumbbell: Dumbbell,
  brain: Brain,
  code: Code2,
  heart: Heart,
  moon: Moon,
  sun: Sun,
  wallet: Wallet,
  'pen-tool': PenTool,
  footprints: Footprints,
  coffee: Coffee,
  music: Music,
  sparkles: Sparkles,
  clock: Clock,
  'check-circle': CheckCircle2,
  activity: Activity,
  leaf: Leaf,
  briefcase: Briefcase,
  feather: Feather,
  compass: Compass,
  layers: Layers,
  award: Award,
};

export const HABIT_ICON_LIST = Object.entries(HABIT_ICON_MAP).map(([key, Icon]) => ({
  key,
  Icon,
  label: key
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' '),
}));

export function getHabitIcon(name?: string): LucideIcon {
  if (!name) return Target;
  return HABIT_ICON_MAP[name] || Target;
}
