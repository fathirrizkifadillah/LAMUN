import {
  Buildings,
  Drop,
  Flame,
  HandHeart,
  HouseLine,
  Lightbulb,
  Mountains,
  NotePencil,
  PawPrint,
  RoadHorizon,
  ShieldWarning,
  Waves,
  Wind,
} from '@phosphor-icons/react';
import type { CategoryIconKey } from '../types/lamun';

interface CategoryIconProps {
  name: CategoryIconKey;
  size?: number;
  className?: string;
}

export function CategoryIcon({ name, size = 20, className = '' }: CategoryIconProps) {
  const props = { size, weight: 'bold' as const, className };

  switch (name) {
    case 'landslide':
      return <Mountains {...props} />;
    case 'flood':
      return <Waves {...props} />;
    case 'fire':
      return <Flame {...props} />;
    case 'wildlife':
      return <PawPrint {...props} />;
    case 'crime':
      return <ShieldWarning {...props} />;
    case 'domestic':
      return <HouseLine {...props} />;
    case 'social':
      return <HandHeart {...props} />;
    case 'storm':
      return <Wind {...props} />;
    case 'infrastructure':
      return <RoadHorizon {...props} />;
    case 'lightbulb':
      return <Lightbulb {...props} />;
    case 'drainage':
      return <Drop {...props} />;
    case 'building':
      return <Buildings {...props} />;
    case 'custom':
      return <NotePencil {...props} />;
  }
}
