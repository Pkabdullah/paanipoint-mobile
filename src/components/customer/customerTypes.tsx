import React from 'react';
import Svg, {
  Path,
  Rect,
  Ellipse,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
} from 'react-native-svg';
import { SupplierSortMode } from '../../services/supplierRanking';

export interface AppNotification {
  id: string;
  title: string;
  urduTitle: string;
  body: string;
  urduBody: string;
  time: string;
  unread: boolean;
}

export interface ActiveOrder {
  id: string; // Pattern: ORD-261209-0001
  plantId: string;
  plantName: string;
  riderId: string;
  riderName: string;
  riderPhone: string;
  riderVehicle: string;
  eta: string;
  itemsSummary: string;
  totalBottles: number;
  emptyReturn: number;
  totalAmount: number;
  paymentMode: 'cod' | 'khata';
  stepIndex: number;
}

export type BottomTab = 'home' | 'khata' | 'offers' | 'profile';

export const SORT_OPTIONS: { id: SupplierSortMode; en: string; ur: string }[] = [
  { id: 'recommended', en: 'Smart Match', ur: 'بہترین انتخاب' },
  { id: 'nearest', en: 'Nearest', ur: 'قریب ترین' },
  { id: 'price', en: 'Best Price', ur: 'کم قیمت' },
  { id: 'rating', en: 'Top Rated', ur: 'اعلیٰ ریٹنگ' },
];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'NTF-01',
    title: 'Rider Out for Delivery',
    urduTitle: 'رائیڈر ڈلیوری کے لیے نکل چکا ہے',
    body: 'Kamran Ahmed is on the way with your 2 × 19L bottles (ETA 15–20 min).',
    urduBody: 'کامران احمد آپ کی 2 × 19L بوتلیں لے کر نکل چکے ہیں (15–20 منٹ)۔',
    time: '5m ago',
    unread: true,
  },
  {
    id: 'NTF-02',
    title: 'Welcome Bottle Deal Active',
    urduTitle: 'ویلکم آفر دستیاب ہے',
    body: 'Claim Rs. 30 OFF per 19L bottle on your next doorstep refill.',
    urduBody: 'اگلے آرڈر پر فی 19L بوتل 30 روپے رعایت حاصل کریں۔',
    time: '1h ago',
    unread: true,
  },
];

export function DualBottleSplashGraphic() {
  return (
    <Svg width={92} height={88} viewBox="0 0 100 96" fill="none">
      <Defs>
        <SvgLinearGradient id="bGrad1" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#BAE6FD" />
          <Stop offset="100%" stopColor="#38BDF8" />
        </SvgLinearGradient>
        <SvgLinearGradient id="bGrad2" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#E0F2FE" />
          <Stop offset="100%" stopColor="#7DD3FC" />
        </SvgLinearGradient>
      </Defs>
      <Ellipse cx="50" cy="84" rx="40" ry="7" fill="#BAE6FD" opacity={0.45} />
      <Path
        d="M12 81c7-10 15-12 22-5M88 81c-7-10-15-12-22-5"
        stroke="#E0F2FE"
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <Rect x="24" y="16" width="14" height="6" rx="2" fill="#0C4A6E" />
      <Path
        d="M23 22h16l6 9v37c0 3-2.2 5-5 5H22c-2.8 0-5-2-5-5V31l6-9Z"
        fill="url(#bGrad1)"
        stroke="#FFFFFF"
        strokeWidth={1.6}
      />
      <Rect
        x="18"
        y="42"
        width="26"
        height="12"
        rx="2.5"
        fill="#FFFFFF"
        opacity={0.9}
      />
      <Rect x="57" y="12" width="16" height="6" rx="2" fill="#0C4A6E" />
      <Path
        d="M56 18h18l7 10v41c0 3.2-2.5 5.5-5.5 5.5h-21c-3 0-5.5-2.3-5.5-5.5V28l7-10Z"
        fill="url(#bGrad2)"
        stroke="#FFFFFF"
        strokeWidth={1.8}
      />
      <Rect
        x="50"
        y="40"
        width="30"
        height="14"
        rx="3"
        fill="#FFFFFF"
        opacity={0.95}
      />
      <Path
        d="M65 43.2c2.2 2.8 3.5 4.4 3.5 6a3.5 3.5 0 0 1-7 0c0-1.6 1.3-3.2 3.5-6Z"
        fill="#0284C7"
      />
    </Svg>
  );
}