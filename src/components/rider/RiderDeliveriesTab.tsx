import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  Linking,
} from 'react-native';
import {
  Truck,
  Phone,
  MessageCircle,
  MapPin,
  CheckCircle2,
  Droplets,
  Award,
  Wallet,
  Building2,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Navigation,
  ClipboardCheck,
  X,
  Check,
} from 'lucide-react-native';
import {
  RiderStopItem,
  RiderHistoryFilter,
  RiderStatsSummary,
  formatDateLabel,
  toDateKey,
} from './types';

interface RiderDeliveriesTabProps {
  lang: 'en' | 'ur';
  stops: RiderStopItem[];
  todayKey: string;
  yesterdayKey: string;
  monthPrefix: string;
  remainingForBonus: number;
  onConfirmDelivery: (stopId: string, emptyReturned: number) => Promise<void>;
  onTriggerHaptic: () => void;
}

export function RiderDeliveriesTab({
  lang,
  stops,
  todayKey,
  yesterdayKey,
  monthPrefix,
  remainingForBonus,
  onConfirmDelivery,
  onTriggerHaptic,
}: RiderDeliveriesTabProps) {
  const [tab, setTab] = useState<'pending' | 'done'>('pending');
  const [historyFilter, setHistoryFilter] = useState<RiderHistoryFilter>('today');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [handoverOpen, setHandoverOpen] = useState(false);

  const initDt = useMemo(() => new Date(todayKey + 'T12:00:00'), [todayKey]);
  const [calYear, setCalYear] = useState(initDt.getFullYear());
  const [calMonth, setCalMonth] = useState(initDt.getMonth());

  const [completingStop, setCompletingStop] = useState<RiderStopItem | null>(null);
  const [selectedEmpties, setSelectedEmpties] = useState<number>(0);

  const pendingStops = useMemo(() => stops.filter((s) => s.status === 'pending'), [stops]);
  const doneStops = useMemo(() => stops.filter((s) => s.status === 'delivered'), [stops]);

  const computeSummary = (items: RiderStopItem[]): RiderStatsSummary => ({
    rides: items.length,
    bottles: items.reduce((sum, s) => sum + s.bottles, 0),
    empties: items.reduce((sum, s) => sum + (s.emptyReturned ?? s.bottles), 0),
    cash: items
      .filter((s) => s.paymentType === 'COD')
      .reduce((sum, s) => sum + s.amountToCollect, 0),
  });

  const filteredStats = useMemo(() => {
    if (historyFilter === 'today') {
      const tItems = doneStops.filter((s) => (s.deliveredDateKey || todayKey) === todayKey);
      return { label: lang === 'en' ? 'Today' : 'آج', ...computeSummary(tItems) };
    }
    if (historyFilter === 'yesterday') {
      const yItems = doneStops.filter((s) => s.deliveredDateKey === yesterdayKey);
      return { label: lang === 'en' ? 'Yesterday' : 'کل', ...computeSummary(yItems) };
    }
    if (historyFilter === 'monthly') {
      const mItems = doneStops.filter((s) => (s.deliveredDateKey || todayKey).startsWith(monthPrefix));
      return { label: lang === 'en' ? 'This Month' : 'اس مہینے', ...computeSummary(mItems) };
    }
    const dItems = doneStops.filter((s) => (s.deliveredDateKey || todayKey) === selectedDateKey);
    return { label: formatDateLabel(selectedDateKey), ...computeSummary(dItems) };
  }, [historyFilter, selectedDateKey, todayKey, yesterdayKey, monthPrefix, doneStops, lang]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(calYear, calMonth, 1).getDay();
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: { day: number | null; dateKey: string | null; future: boolean }[] = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, dateKey: null, future: false });
    }
    for (let day = 1; day <= totalDays; day++) {
      const key = toDateKey(new Date(calYear, calMonth, day));
      cells.push({ day, dateKey: key, future: key > todayKey });
    }
    return cells;
  }, [calYear, calMonth, todayKey]);

  const monthLabel = useMemo(
    () => new Date(calYear, calMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    [calYear, calMonth]
  );

  const openCalendarModal = () => {
    onTriggerHaptic();
    const target =
      historyFilter === 'calendar_date'
        ? selectedDateKey
        : historyFilter === 'yesterday'
        ? yesterdayKey
        : todayKey;
    const parts = target.split('-').map(Number);
    if (parts.length === 3) {
      setCalYear(parts[0]);
      setCalMonth(parts[1] - 1);
    }
    setCalendarOpen(true);
  };

  const handleCall = (phone: string) => {
    onTriggerHaptic();
    if (phone) Linking.openURL(`tel:${phone}`).catch(() => {});
  };

  const handleWhatsApp = (stop: RiderStopItem) => {
    onTriggerHaptic();
    const cleanPhone = stop.phone.replace(/[^0-9]/g, '');
    if (!cleanPhone) return;
    const intlPhone = cleanPhone.startsWith('0') ? `92${cleanPhone.slice(1)}` : cleanPhone;
    const msg = encodeURIComponent(
      `Assalam-o-Alaikum ${stop.customerName}, your rider is arriving with ${stop.bottles} 19L water ${
        stop.bottles === 1 ? 'bottle' : 'bottles'
      }.`
    );
    Linking.openURL(`https://wa.me/${intlPhone}?text=${msg}`).catch(() => {});
  };

  const handleNavigateMap = (stop: RiderStopItem) => {
    onTriggerHaptic();
    const query = encodeURIComponent(`${stop.addressDetail}, ${stop.zone}`);
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`).catch(() => {});
  };

  const handleConfirmSheet = async () => {
    if (!completingStop) return;
    const stopId = completingStop.id;
    const empties = selectedEmpties;
    setCompletingStop(null);
    await onConfirmDelivery(stopId, empties);
  };

  return (
    <>
      <View style={{ paddingHorizontal: 18, paddingTop: 16, gap: 14 }}>
        {/* Performance & History Card */}
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 20,
            padding: 15,
            borderWidth: 1,
            borderColor: '#BAE6FD',
            gap: 12,
          }}
        >
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {(
              [
                { id: 'today', label: lang === 'en' ? 'Today' : 'آج' },
                { id: 'yesterday', label: lang === 'en' ? 'Yesterday' : 'کل' },
                { id: 'monthly', label: lang === 'en' ? 'Monthly' : 'ماہانہ' },
              ] as const
            ).map((pill) => {
              const active = historyFilter === pill.id;
              return (
                <TouchableOpacity
                  key={pill.id}
                  onPress={() => {
                    onTriggerHaptic();
                    setHistoryFilter(pill.id);
                  }}
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 6,
                    borderRadius: 10,
                    backgroundColor: active ? '#0284C7' : '#F8FAFC',
                    borderWidth: 1,
                    borderColor: active ? '#0284C7' : '#CBD5E1',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 11.5,
                      color: active ? '#FFFFFF' : '#0F172A',
                    }}
                  >
                    {pill.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              onPress={openCalendarModal}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 10,
                backgroundColor: historyFilter === 'calendar_date' ? '#0369A1' : '#E0F2FE',
                borderWidth: 1,
                borderColor: historyFilter === 'calendar_date' ? '#0369A1' : '#BAE6FD',
              }}
            >
              <CalendarIcon
                size={13}
                color={historyFilter === 'calendar_date' ? '#FFFFFF' : '#0284C7'}
              />
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 11.5,
                  color: historyFilter === 'calendar_date' ? '#FFFFFF' : '#0284C7',
                }}
              >
                {historyFilter === 'calendar_date'
                  ? selectedDateKey
                  : lang === 'en'
                  ? 'Calendar'
                  : 'کیلنڈر'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1, backgroundColor: '#F0F9FF', borderRadius: 14, padding: 11, alignItems: 'center' }}>
              <Truck size={16} color="#0284C7" />
              <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 18, color: '#0F172A', marginTop: 4 }}>
                {filteredStats.rides}
              </Text>
              <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 11, color: '#475569' }}>
                {lang === 'en' ? 'Rides Done' : 'ڈیلیوری'}
              </Text>
            </View>

            <View style={{ flex: 1, backgroundColor: '#ECFDF5', borderRadius: 14, padding: 11, alignItems: 'center' }}>
              <Award size={16} color="#059669" />
              <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 18, color: '#059669', marginTop: 4 }}>
                {filteredStats.bottles}
              </Text>
              <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 11, color: '#475569' }}>
                {lang === 'en' ? 'Bottles' : 'بوتلیں'}
              </Text>
            </View>

            <View style={{ flex: 1, backgroundColor: '#EFF6FF', borderRadius: 14, padding: 11, alignItems: 'center' }}>
              <Wallet size={16} color="#1D4ED8" />
              <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15.5, color: '#1D4ED8', marginTop: 5 }}>
                Rs.{filteredStats.cash.toLocaleString()}
              </Text>
              <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 11, color: '#475569', marginTop: 1 }}>
                {lang === 'en' ? 'Cash' : 'نقد رقم'}
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 4 }}>
            <Text style={{ flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 12, color: '#065F46' }}>
              {remainingForBonus > 0
                ? lang === 'en'
                  ? `${remainingForBonus} rides left for today's bonus`
                  : `آج کے بونس کے لیے ${remainingForBonus} ڈیلیوری باقی`
                : lang === 'en'
                ? 'Daily bonus target completed!'
                : 'آج کا بونس ہدف مکمل ہو گیا!'}
            </Text>

            <TouchableOpacity
              onPress={() => {
                onTriggerHaptic();
                setHandoverOpen(true);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 11,
                paddingVertical: 7,
                borderRadius: 10,
                backgroundColor: '#0369A1',
              }}
            >
              <ClipboardCheck size={14} color="#FFFFFF" />
              <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11.5, color: '#FFFFFF' }}>
                {lang === 'en' ? 'Shop Handover' : 'حساب کتاب'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Sub-tabs: To Deliver vs Completed */}
        <View style={{ flexDirection: 'row', backgroundColor: '#E2E8F0', borderRadius: 14, padding: 4, gap: 4 }}>
          <TouchableOpacity
            onPress={() => {
              onTriggerHaptic();
              setTab('pending');
            }}
            style={{
              flex: 1,
              paddingVertical: 10,
              borderRadius: 11,
              alignItems: 'center',
              backgroundColor: tab === 'pending' ? '#FFFFFF' : 'transparent',
            }}
          >
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 13,
                color: tab === 'pending' ? '#0369A1' : '#64748B',
              }}
            >
              {lang === 'en' ? `To Deliver (${pendingStops.length})` : `باقی آرڈرز (${pendingStops.length})`}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              onTriggerHaptic();
              setTab('done');
            }}
            style={{
              flex: 1,
              paddingVertical: 10,
              borderRadius: 11,
              alignItems: 'center',
              backgroundColor: tab === 'done' ? '#FFFFFF' : 'transparent',
            }}
          >
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 13,
                color: tab === 'done' ? '#059669' : '#64748B',
              }}
            >
              {lang === 'en' ? `Completed (${doneStops.length})` : `مکمل شدہ (${doneStops.length})`}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Delivery Stops */}
        {tab === 'pending' ? (
          pendingStops.length === 0 ? (
            <View
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 20,
                padding: 28,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: '#E0F2FE',
              }}
            >
              <CheckCircle2 size={36} color="#16A34A" />
              <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, color: '#0F172A', marginTop: 10 }}>
                {lang === 'en' ? 'All Deliveries Done!' : 'تمام ڈیلیوری مکمل ہو گئیں!'}
              </Text>
              <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 12.5, color: '#64748B', marginTop: 4 }}>
                {lang === 'en' ? 'No pending stops right now.' : 'اس وقت کوئی آرڈر باقی نہیں ہے۔'}
              </Text>
            </View>
          ) : (
            pendingStops.map((stop) => (
              <View
                key={stop.id}
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 20,
                  padding: 16,
                  borderWidth: 1,
                  borderColor: '#BAE6FD',
                  gap: 12,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 17, color: '#0F172A' }}>
                      {stop.customerName}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
                      <MapPin size={14} color="#0284C7" />
                      <Text style={{ flex: 1, fontFamily: 'Inter_500Medium', fontSize: 13, color: '#334155' }}>
                        {stop.zone} • {stop.addressDetail}
                      </Text>
                    </View>
                  </View>

                  <View style={{ backgroundColor: '#E0F2FE', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Droplets size={14} color="#0369A1" />
                      <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, color: '#0369A1' }}>
                        {stop.bottles} × 19L
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View
                    style={{
                      flex: 1,
                      backgroundColor: '#F8FAFC',
                      borderRadius: 12,
                      padding: 10,
                      borderWidth: 1,
                      borderColor: '#E2E8F0',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Building2 size={15} color="#475569" />
                    <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 12, color: '#334155' }}>
                      {stop.floorLabel || 'Ground'} • {stop.hasLift ? 'Lift' : 'Stairs'}
                    </Text>
                  </View>

                  <View
                    style={{
                      flex: 1,
                      backgroundColor: stop.paymentType === 'COD' ? '#FEF3C7' : '#EFF6FF',
                      borderRadius: 12,
                      padding: 10,
                      borderWidth: 1,
                      borderColor: stop.paymentType === 'COD' ? '#FDE68A' : '#BFDBFE',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 12.5,
                        color: stop.paymentType === 'COD' ? '#92400E' : '#1D4ED8',
                      }}
                    >
                      {stop.paymentType === 'COD'
                        ? lang === 'en'
                          ? `Cash: Rs. ${stop.amountToCollect}`
                          : `نقد لیں: Rs. ${stop.amountToCollect}`
                        : lang === 'en'
                        ? 'Khata (No Cash)'
                        : 'کھاتہ (نقد نہیں)'}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => handleCall(stop.phone)}
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      paddingVertical: 11,
                      borderRadius: 12,
                      backgroundColor: '#F1F5F9',
                      borderWidth: 1,
                      borderColor: '#CBD5E1',
                    }}
                  >
                    <Phone size={15} color="#0F172A" />
                    <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12.5, color: '#0F172A' }}>
                      {lang === 'en' ? 'Call' : 'کال'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleWhatsApp(stop)}
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      paddingVertical: 11,
                      borderRadius: 12,
                      backgroundColor: '#ECFDF5',
                      borderWidth: 1,
                      borderColor: '#A7F3D0',
                    }}
                  >
                    <MessageCircle size={15} color="#059669" />
                    <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12.5, color: '#059669' }}>
                      WhatsApp
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleNavigateMap(stop)}
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      paddingVertical: 11,
                      borderRadius: 12,
                      backgroundColor: '#EFF6FF',
                      borderWidth: 1,
                      borderColor: '#BFDBFE',
                    }}
                  >
                    <Navigation size={15} color="#1D4ED8" />
                    <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12.5, color: '#1D4ED8' }}>
                      {lang === 'en' ? 'Map' : 'راستہ'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={() => {
                    onTriggerHaptic();
                    setCompletingStop(stop);
                    setSelectedEmpties(stop.bottles);
                  }}
                  activeOpacity={0.88}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    paddingVertical: 14,
                    borderRadius: 14,
                    backgroundColor: '#16A34A',
                  }}
                >
                  <CheckCircle2 size={18} color="#FFFFFF" />
                  <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14.5, color: '#FFFFFF' }}>
                    {lang === 'en' ? 'Mark Delivered' : 'ڈیلیور ہو گیا'}
                  </Text>
                </TouchableOpacity>
              </View>
            ))
          )
        ) : (
          doneStops.map((stop) => (
            <View
              key={stop.id}
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 18,
                padding: 14,
                borderWidth: 1,
                borderColor: '#E2E8F0',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, color: '#0F172A' }}>
                  {stop.customerName}
                </Text>
                <Text style={{ fontFamily: 'Inter_400Regular', fontSize: 12, color: '#64748B', marginTop: 2 }}>
                  {stop.bottles} delivered • {stop.emptyReturned ?? stop.bottles} empties back • {stop.deliveredAt}
                </Text>
              </View>

              <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: '#DCFCE7' }}>
                <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11.5, color: '#15803D' }}>
                  {stop.paymentType === 'COD' ? `Rs. ${stop.amountToCollect}` : 'Khata'}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Empty Bottles Modal */}
      <Modal
        visible={Boolean(completingStop)}
        transparent
        animationType="fade"
        onRequestClose={() => setCompletingStop(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 17, color: '#0F172A' }}>
                {lang === 'en' ? 'Empty Bottles Returned?' : 'کتنی خالی بوتلیں واپس ملیں؟'}
              </Text>
              <TouchableOpacity
                onPress={() => setCompletingStop(null)}
                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={16} color="#0F172A" />
              </TouchableOpacity>
            </View>

            {completingStop ? (
              <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 13.5, color: '#475569' }}>
                {completingStop.customerName} • {completingStop.bottles} filled{' '}
                {completingStop.bottles === 1 ? 'bottle' : 'bottles'} given
              </Text>
            ) : null}

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {Array.from({ length: (completingStop?.bottles ?? 3) + 2 }, (_, idx) => idx).map((num) => {
                const active = selectedEmpties === num;
                return (
                  <TouchableOpacity
                    key={num}
                    onPress={() => {
                      onTriggerHaptic();
                      setSelectedEmpties(num);
                    }}
                    style={{
                      minWidth: 54,
                      height: 52,
                      borderRadius: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: active ? '#0284C7' : '#F1F5F9',
                      borderWidth: 1.5,
                      borderColor: active ? '#0284C7' : '#CBD5E1',
                    }}
                  >
                    <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 18, color: active ? '#FFFFFF' : '#0F172A' }}>
                      {num}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              onPress={handleConfirmSheet}
              style={{ paddingVertical: 14, borderRadius: 14, alignItems: 'center', backgroundColor: '#16A34A', marginTop: 4 }}
            >
              <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, color: '#FFFFFF' }}>
                {lang === 'en' ? `Confirm (${selectedEmpties} Empties Back)` : `تصدیق کریں (${selectedEmpties} خالی بوتلیں)`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Shop Handover Modal */}
      <Modal visible={handoverOpen} transparent animationType="fade" onRequestClose={() => setHandoverOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 17, color: '#0F172A' }}>
                {lang === 'en' ? `Shop Handover (${filteredStats.label})` : `دکان کا حساب (${filteredStats.label})`}
              </Text>
              <TouchableOpacity
                onPress={() => setHandoverOpen(false)}
                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={16} color="#0F172A" />
              </TouchableOpacity>
            </View>

            <View style={{ backgroundColor: '#F0F9FF', borderRadius: 16, padding: 14, gap: 10, borderWidth: 1, borderColor: '#BAE6FD' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 13.5, color: '#334155' }}>
                  {lang === 'en' ? 'Total Rides Done' : 'مکمل ڈیلیوری'}
                </Text>
                <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, color: '#0F172A' }}>
                  {filteredStats.rides}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 13.5, color: '#334155' }}>
                  {lang === 'en' ? 'Filled Bottles Given' : 'دی گئی بھری بوتلیں'}
                </Text>
                <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, color: '#0284C7' }}>
                  {filteredStats.bottles}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 13.5, color: '#334155' }}>
                  {lang === 'en' ? 'Empty Bottles Returned' : 'واپس لی گئی خالی بوتلیں'}
                </Text>
                <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, color: '#059669' }}>
                  {filteredStats.empties}
                </Text>
              </View>
              <View style={{ height: 1, backgroundColor: '#BAE6FD', marginVertical: 2 }} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, color: '#0F172A' }}>
                  {lang === 'en' ? 'Cash to Hand Over' : 'دکاندار کو نقد رقم'}
                </Text>
                <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 18, color: '#0369A1' }}>
                  Rs. {filteredStats.cash.toLocaleString()}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => setHandoverOpen(false)}
              style={{ paddingVertical: 13, borderRadius: 14, alignItems: 'center', backgroundColor: '#0284C7' }}
            >
              <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, color: '#FFFFFF' }}>
                {lang === 'en' ? 'Done' : 'ٹھیک ہے'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Calendar Modal */}
      <Modal visible={calendarOpen} transparent animationType="fade" onRequestClose={() => setCalendarOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, color: '#0F172A' }}>
                {lang === 'en' ? 'Delivery History' : 'ڈیلیوری ریکارڈ'}
              </Text>
              <TouchableOpacity
                onPress={() => setCalendarOpen(false)}
                style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={15} color="#0F172A" />
              </TouchableOpacity>
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#F8FAFC',
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 11,
                marginBottom: 10,
              }}
            >
              <TouchableOpacity
                onPress={() => {
                  if (calMonth === 0) {
                    setCalYear((y) => y - 1);
                    setCalMonth(11);
                  } else {
                    setCalMonth((m) => m - 1);
                  }
                }}
                style={{ padding: 4 }}
              >
                <ChevronLeft size={18} color="#0284C7" />
              </TouchableOpacity>
              <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13.5, color: '#0F172A' }}>
                {monthLabel}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  if (calMonth === 11) {
                    setCalYear((y) => y + 1);
                    setCalMonth(0);
                  } else {
                    setCalMonth((m) => m + 1);
                  }
                }}
                style={{ padding: 4 }}
              >
                <ChevronRight size={18} color="#0284C7" />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', marginBottom: 6 }}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => (
                <View key={w} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10.5, color: '#64748B' }}>{w}</Text>
                </View>
              ))}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {calendarCells.map((cell, i) => {
                if (!cell.day || !cell.dateKey) {
                  return <View key={`blank-${i}`} style={{ width: '14.28%', height: 42 }} />;
                }
                const active = cell.dateKey === selectedDateKey;
                const isToday = cell.dateKey === todayKey;

                return (
                  <TouchableOpacity
                    key={cell.dateKey}
                    disabled={cell.future}
                    onPress={() => {
                      setSelectedDateKey(cell.dateKey!);
                      setHistoryFilter('calendar_date');
                      setCalendarOpen(false);
                    }}
                    style={{
                      width: '14.28%',
                      height: 42,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 10,
                      backgroundColor: active ? '#0284C7' : isToday ? '#E0F2FE' : 'transparent',
                      opacity: cell.future ? 0.3 : 1,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 12.5,
                        color: active ? '#FFFFFF' : isToday ? '#0284C7' : '#0F172A',
                      }}
                    >
                      {cell.day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 12,
                paddingTop: 10,
                borderTopWidth: 1,
                borderTopColor: '#E2E8F0',
              }}
            >
              <TouchableOpacity
                onPress={() => {
                  setSelectedDateKey(todayKey);
                  setHistoryFilter('today');
                  setCalendarOpen(false);
                }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <Check size={14} color="#0284C7" />
                <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12, color: '#0284C7' }}>Today</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setCalendarOpen(false)}
                style={{ backgroundColor: '#0369A1', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10 }}
              >
                <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12, color: '#FFFFFF' }}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}