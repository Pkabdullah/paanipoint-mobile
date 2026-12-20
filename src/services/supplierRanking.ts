export type SupplierSortMode = 'recommended' | 'nearest' | 'price' | 'rating';

export interface BottleCatalogItem {
  sku: string;
  sizeLabel: string;
  liters: number;
  price: number;
  returnable: boolean;
  description: string;
}

export interface ROPlant {
  id: string; // Pattern: PLT-KHI-001
  name: string;
  urduName: string;
  area: string;
  distanceKm: number;
  pricePerBottle: number;
  tds: number;
  rating: number;
  reviewCount: number;
  isOpen: boolean;
  workingHours: string;
  etaMinutes: string;
  riderId: string; // Pattern: RDR-001-01
  riderName: string;
  riderPhone: string;
  riderVehicle: string;
  catalog: BottleCatalogItem[];
}
export interface DeliveryConfig {
  mode: 'free' | 'flat' | 'custom';
  flatFee: number;
  zoneFees: Record<string, number>;
}
export function filterAndRankSuppliers(
  suppliers: ROPlant[],
  query: string,
  sortMode: SupplierSortMode,
  userArea?: string
): ROPlant[] {
  const q = query.trim().toLowerCase();
  const safeSuppliers = Array.isArray(suppliers) ? suppliers : [];

  const filtered = q
    ? safeSuppliers.filter((p) => {
        const catalogList = Array.isArray(p.catalog) ? p.catalog : [];
        return (
          p.name.toLowerCase().includes(q) ||
          (p.urduName || '').toLowerCase().includes(q) ||
          p.area.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          `tds ${p.tds}`.includes(q) ||
          catalogList.some((c) => c.sizeLabel.toLowerCase().includes(q))
        );
      })
    : [...safeSuppliers];

  return filtered.sort((a, b) => {
    // Always keep currently OPEN suppliers above CLOSED ones
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;

    if (sortMode === 'nearest') {
      return (a.distanceKm ?? 0) - (b.distanceKm ?? 0);
    }
    if (sortMode === 'price') {
      return (a.pricePerBottle ?? 0) - (b.pricePerBottle ?? 0);
    }
    if (sortMode === 'rating') {
      const scoreA = (a.rating ?? 0) * Math.log10((a.reviewCount ?? 0) + 10);
      const scoreB = (b.rating ?? 0) * Math.log10((b.reviewCount ?? 0) + 10);
      return scoreB - scoreA;
    }

    // Smart "Recommended" composite score (area match + proximity + rating + price + low TDS)
    const areaLower = (userArea || '').toLowerCase();
    const areaBoostA =
      areaLower && (a.area || '').toLowerCase().includes(areaLower) ? 1.5 : 0;
    const areaBoostB =
      areaLower && (b.area || '').toLowerCase().includes(areaLower) ? 1.5 : 0;

    const smartA =
      areaBoostA +
      (a.rating ?? 0) * 1.4 -
      (a.distanceKm ?? 0) * 0.35 -
      (a.pricePerBottle ?? 0) * 0.012 -
      (a.tds ?? 0) * 0.005;
    const smartB =
      areaBoostB +
      (b.rating ?? 0) * 1.4 -
      (b.distanceKm ?? 0) * 0.35 -
      (b.pricePerBottle ?? 0) * 0.012 -
      (b.tds ?? 0) * 0.005;

    return smartB - smartA;
  });
}