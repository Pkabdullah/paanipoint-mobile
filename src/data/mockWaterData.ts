import { ROPlant } from '../services/supplierRanking';

export interface SponseeBanner {
  id: string;
  badge: string;
  urduBadge: string;
  title: string;
  urduTitle: string;
  subtitle: string;
  urduSubtitle: string;
  ctaText: string;
  urduCtaText: string;
  colors: [string, string];
  promoDiscountPerBottle?: number;
  sponsorName: string;
}

export interface KhataEntry {
  id: string;
  orderNumber: string;
  date: string;
  itemsSummary: string;
  emptyReturned: number;
  amount: number;
  paymentMode: 'cod' | 'khata';
  note: string;
}

export const KARACHI_PLANTS: ROPlant[] = [
  {
    id: 'PLT-KHI-001',
    name: 'Al-Madina RO Water Plant',
    urduName: 'المدینہ آر او واٹر پلانٹ',
    area: 'Federal B Area • Block 14',
    distanceKm: 1.2,
    pricePerBottle: 150,
    tds: 58,
    rating: 4.8,
    reviewCount: 240,
    isOpen: true,
    workingHours: '08:00 AM – 11:00 PM',
    etaMinutes: '15–20 min',
    riderId: 'RDR-001-01',
    riderName: 'Kamran Ahmed',
    riderPhone: '+923001234567',
    riderVehicle: '70cc Loader • KHI-4821',
    catalog: [
      {
        sku: 'BTL-19L',
        sizeLabel: '19L Bottle',
        liters: 19,
        price: 150,
        returnable: true,
        description: '7-stage RO + UV purified standard refill bottle',
      },
      {
        sku: 'BTL-15L',
        sizeLabel: '15L Bottle',
        liters: 15,
        price: 120,
        returnable: true,
        description: 'Compact dispenser & apartment refill bottle',
      },
      {
        sku: 'BTL-10L',
        sizeLabel: '10L Bottle',
        liters: 10,
        price: 90,
        returnable: true,
        description: 'Easy-carry family & shop bottle',
      },
      {
        sku: 'BTL-01L',
        sizeLabel: '1L Bottle (Pack of 6)',
        liters: 1,
        price: 240,
        returnable: false,
        description: 'Sealed mineral water pack for guests & travel',
      },
    ],
  },
  {
    id: 'PLT-KHI-002',
    name: 'ZamZam Pure Mineral RO',
    urduName: 'زم زم پیور منرل آر او',
    area: 'Gulshan-e-Iqbal • Block 13-D',
    distanceKm: 2.6,
    pricePerBottle: 160,
    tds: 52,
    rating: 4.7,
    reviewCount: 185,
    isOpen: true,
    workingHours: '09:00 AM – 10:30 PM',
    etaMinutes: '20–25 min',
    riderId: 'RDR-002-01',
    riderName: 'Bilal Raza',
    riderPhone: '+923219876543',
    riderVehicle: 'Suzuki Pickup • LEB-9012',
    catalog: [
      {
        sku: 'BTL-19L',
        sizeLabel: '19L Bottle',
        liters: 19,
        price: 160,
        returnable: true,
        description: 'Mineral-enriched 7-stage RO refill bottle',
      },
      {
        sku: 'BTL-10L',
        sizeLabel: '10L Bottle',
        liters: 10,
        price: 95,
        returnable: true,
        description: 'Lightweight kitchen & office bottle',
      },
      {
        sku: 'BTL-01L',
        sizeLabel: '1L Bottle (Pack of 12)',
        liters: 1,
        price: 450,
        returnable: false,
        description: 'Event & office sealed 1L bottles',
      },
    ],
  },
  {
    id: 'PLT-KHI-003',
    name: 'Kausar 7-Stage RO Station',
    urduName: 'کوثر 7 اسٹیج آر او اسٹیشن',
    area: 'North Nazimabad • Block H',
    distanceKm: 3.4,
    pricePerBottle: 140,
    tds: 62,
    rating: 4.5,
    reviewCount: 112,
    isOpen: false,
    workingHours: '08:30 AM – 09:00 PM',
    etaMinutes: '25–30 min',
    riderId: 'RDR-003-01',
    riderName: 'Usman Tariq',
    riderPhone: '+923334567890',
    riderVehicle: '70cc Bike • KHI-7710',
    catalog: [
      {
        sku: 'BTL-19L',
        sizeLabel: '19L Bottle',
        liters: 19,
        price: 140,
        returnable: true,
        description: 'Daily neighborhood RO refill bottle',
      },
      {
        sku: 'BTL-15L',
        sizeLabel: '15L Bottle',
        liters: 15,
        price: 110,
        returnable: true,
        description: 'Medium capacity RO refill bottle',
      },
    ],
  },
];

export const SPONSOR_BANNERS: SponseeBanner[] = [
  {
    id: 'BNR-001',
    badge: 'SPONSORED DEAL • AL-MADINA RO',
    urduBadge: 'اسپانسرڈ آفر • المدینہ آر او',
    title: 'Rs. 30 OFF Per 19L Bottle',
    urduTitle: 'فی 19 لیٹر بوتل 30 روپے رعایت',
    subtitle: 'Tap to apply welcome discount on your next doorstep order.',
    urduSubtitle: 'اگلے آرڈر پر رعایت حاصل کرنے کے لیے کلک کریں۔',
    ctaText: 'Claim Offer',
    urduCtaText: 'آفر حاصل کریں',
    colors: ['#0369A1', '#0284C7'],
    promoDiscountPerBottle: 30,
    sponsorName: 'Al-Madina RO',
  },
  {
    id: 'BNR-002',
    badge: 'FAMILY & OFFICE PACK',
    urduBadge: 'فیملی اور آفس پیکج',
    title: '10 Bottles Monthly Khata',
    urduTitle: '10 بوتلوں کا ماہانہ کھاتہ پیکج',
    subtitle: 'Priority morning dispatch with transparent empty custody log.',
    urduSubtitle: 'صبح کی ترجیحی ڈلیوری اور خالی بوتلوں کا شفاف حساب۔',
    ctaText: 'Order Pack',
    urduCtaText: 'پیکج منگوائیں',
    colors: ['#0F766E', '#0D9488'],
    promoDiscountPerBottle: 15,
    sponsorName: 'AquaShield KHI',
  },
];

export const INITIAL_KHATA_HISTORY: KhataEntry[] = [
  {
    id: 'KHT-003',
    orderNumber: 'ORD-261209-0001',
    date: 'Today, 10:30 AM',
    itemsSummary: '2 × 19L Bottle',
    emptyReturned: 2,
    amount: 300,
    paymentMode: 'khata',
    note: 'Routine morning drop',
  },
  {
    id: 'KHT-002',
    orderNumber: 'ORD-261206-0014',
    date: '06 Dec 2026',
    itemsSummary: '2 × 19L Bottle',
    emptyReturned: 2,
    amount: 300,
    paymentMode: 'khata',
    note: 'Delivered by Kamran Ahmed',
  },
  {
    id: 'KHT-001',
    orderNumber: 'ORD-261202-0008',
    date: '02 Dec 2026',
    itemsSummary: '3 × 19L Bottle',
    emptyReturned: 2,
    amount: 450,
    paymentMode: 'cod',
    note: 'Cash on Delivery',
  },
];