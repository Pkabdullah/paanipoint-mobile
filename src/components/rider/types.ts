export interface RiderStopItem {
  id: string;
  customerName: string;
  phone: string;
  zone: string;
  addressDetail: string;
  bottles: number;
  floorLabel?: string;
  hasLift?: boolean;
  paymentType: 'COD' | 'Khata';
  amountToCollect: number;
  status: 'pending' | 'delivered';
  emptyReturned?: number;
  deliveredAt?: string;
  deliveredDateKey?: string;
}

export type RiderHistoryFilter = 'today' | 'yesterday' | 'monthly' | 'calendar_date';

export interface RiderStatsSummary {
  rides: number;
  bottles: number;
  empties: number;
  cash: number;
}

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateLabel(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3) return dateKey;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function mapOrderRowToStop(row: any): RiderStopItem {
  const isDelivered = row.status === 'delivered';
  const createdDt = row.created_at ? new Date(row.created_at) : new Date();
  const deliveredDt = row.updated_at ? new Date(row.updated_at) : createdDt;
  const paymentLower = String(row.payment_mode || '').toLowerCase();
  const paymentType: 'COD' | 'Khata' = paymentLower === 'cod' ? 'COD' : 'Khata';

  return {
    id: String(row.id),
    customerName: String(row.customer_name || 'Customer'),
    phone: String(row.customer_phone || ''),
    zone: String(row.delivery_area || 'Karachi'),
    addressDetail: String(row.delivery_address || ''),
    bottles: Number(row.total_bottles) || 1,
    floorLabel: row.floor_label ? String(row.floor_label) : 'Ground',
    hasLift: typeof row.has_lift === 'boolean' ? row.has_lift : true,
    paymentType,
    amountToCollect: paymentType === 'COD' ? Number(row.total_amount) || 0 : 0,
    status: isDelivered ? 'delivered' : 'pending',
    emptyReturned: typeof row.empty_return === 'number' ? row.empty_return : undefined,
    deliveredAt: isDelivered
      ? deliveredDt.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
        })
      : undefined,
    deliveredDateKey: isDelivered ? toDateKey(deliveredDt) : undefined,
  };
}