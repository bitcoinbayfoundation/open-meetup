import { hasText } from '@/lib/text'

// Map BTC Map icon values to human-readable categories
const CATEGORY_MAP: Record<string, string> = {
  restaurant: 'food & drink',
  lunch_dining: 'food & drink',
  local_cafe: 'food & drink',
  sports_bar: 'food & drink',
  local_atm: 'atm',
  home: 'real estate',
  storefront: 'retail',
  content_cut: 'services',
  design_services: 'services',
  engineering: 'services',
  build: 'services',
  construction: 'services',
  car_repair: 'automotive',
  directions_car: 'automotive',
  computer: 'technology',
  hardware: 'technology',
  medical_services: 'health',
  dentistry: 'health',
  fitness_center: 'health',
  spa: 'health',
  sauna: 'health',
  diamond: 'retail',
  watch: 'retail',
  lock: 'services',
  palette: 'services',
  photo_camera: 'services',
  local_florist: 'retail',
  grass: 'services',
  celebration: 'entertainment',
  toys: 'entertainment',
  videogame_asset: 'entertainment',
  vaping_rooms: 'retail',
  colorize: 'services',
  group: 'community',
  business: 'business',
}

/** The human-readable category for a BTC Map icon; icons we don't know are 'other'. */
export function getCategory(icon: string): string {
  const category: string | undefined = CATEGORY_MAP[icon]
  return hasText(category) ? category : 'other'
}
