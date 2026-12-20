import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Droplets,
  TrendingUp,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  X,
  Check,
} from 'lucide-react-native';
import { OWNER_THEME } from './ownerTheme';

export interface PlantPerformanceMetrics {
  bottlesDeliveredToday: number;
  bottlesDeliveredMonth: number;
  emptyCollectedToday: number;
  earningsToday: number;
  earningsYesterday: number;
  earningsWeekly: number;
  earningsMonthly: number;
  cashCollectedToday: number;
  khataAddedToday: number;
  expensesMonthly: number;
}

export interface DailyEarningsHistoryEntry {
  earnings: number;
  cash: number;
  khata: number;
  bottles: number;
}

export type EarningsFilterMode =
  | 'today'
  | 'yesterday'
  | 'weekly'
  | 'monthly'
  | 'calendar_date';

interface OwnerAnalyticsCardProps {
  metrics: PlantPerformanceMetrics;
  rate19L?: number;
  historyByDate?: Record<string, DailyEarningsHistoryEntry>;
  onQuickCounterSale?: () => void;
}

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateLabel(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3) return dateKey;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function safeNum(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

export function OwnerAnalyticsCard({
  metrics,
  rate19L,
  historyByDate,
}: OwnerAnalyticsCardProps) {
  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const yesterdayKey = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toDateKey(d);
  }, []);

  const [filterMode, setFilterMode] = useState<EarningsFilterMode>('today');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [showQuickDays, setShowQuickDays] = useState(false);

  const initDt = useMemo(() => new Date(todayKey + 'T12:00:00'), [todayKey]);
  const [calYear, setCalYear] = useState(initDt.getFullYear());
  const [calMonth, setCalMonth] = useState(initDt.getMonth());

  const bottlesToday = safeNum(metrics?.bottlesDeliveredToday);
  const bottlesMonth = safeNum(metrics?.bottlesDeliveredMonth);
  const emptiesToday = safeNum(metrics?.emptyCollectedToday);
  const earningsToday = safeNum(metrics?.earningsToday);
  const earningsYesterday = safeNum(metrics?.earningsYesterday);
  const earningsWeekly = safeNum(metrics?.earningsWeekly);
  const earningsMonthly = safeNum(metrics?.earningsMonthly);
  const cashToday = safeNum(metrics?.cashCollectedToday);
  const khataToday = safeNum(metrics?.khataAddedToday);
  const expensesMonth = safeNum(metrics?.expensesMonthly);
  const hasRate = typeof rate19L === 'number' && rate19L > 0;

  const getDateBreakdown = (dateKey: string): DailyEarningsHistoryEntry => {
    const recorded = historyByDate?.[dateKey];
    if (recorded) {
      return {
        earnings: safeNum(recorded.earnings),
        cash: safeNum(recorded.cash),
        khata: safeNum(recorded.khata),
        bottles: safeNum(recorded.bottles),
      };
    }

    if (dateKey === todayKey) {
      return {
        earnings: earningsToday,
        cash: cashToday,
        khata: khataToday,
        bottles: bottlesToday,
      };
    }

    if (dateKey === yesterdayKey) {
      return {
        earnings: earningsYesterday,
        cash: 0,
        khata: 0,
        bottles:
          hasRate && earningsYesterday > 0
            ? Math.round(earningsYesterday / rate19L!)
            : 0,
      };
    }

    return {
      earnings: 0,
      cash: 0,
      khata: 0,
      bottles: 0,
    };
  };

  const displayStats = useMemo(() => {
    if (filterMode === 'today') {
      const b = getDateBreakdown(todayKey);
      return {
        heading: 'TODAY EARNINGS',
        sub: formatDateLabel(todayKey),
        earnings: b.earnings,
        cash: b.cash,
        khata: b.khata,
        bottles: b.bottles,
      };
    }
    if (filterMode === 'yesterday') {
      const b = getDateBreakdown(yesterdayKey);
      return {
        heading: 'YESTERDAY EARNINGS',
        sub: formatDateLabel(yesterdayKey),
        earnings: b.earnings,
        cash: b.cash,
        khata: b.khata,
        bottles: b.bottles,
      };
    }
    if (filterMode === 'calendar_date') {
      const b = getDateBreakdown(selectedDateKey);
      return {
        heading: 'HISTORY DATE EARNINGS',
        sub: formatDateLabel(selectedDateKey),
        earnings: b.earnings,
        cash: b.cash,
        khata: b.khata,
        bottles: b.bottles,
      };
    }
    if (filterMode === 'weekly') {
      return {
        heading: 'WEEKLY EARNINGS (7D)',
        sub: 'Last 7 days history',
        earnings: earningsWeekly,
        cash: 0,
        khata: 0,
        bottles:
          hasRate && earningsWeekly > 0
            ? Math.round(earningsWeekly / rate19L!)
            : 0,
      };
    }
    return {
      heading: 'MONTHLY EARNINGS (30D)',
      sub: 'Last 30 days history',
      earnings: earningsMonthly,
      cash: 0,
      khata: 0,
      bottles: bottlesMonth,
    };
  }, [
    filterMode,
    selectedDateKey,
    todayKey,
    yesterdayKey,
    earningsToday,
    earningsYesterday,
    earningsWeekly,
    earningsMonthly,
    cashToday,
    khataToday,
    bottlesToday,
    bottlesMonth,
    hasRate,
    rate19L,
    historyByDate,
  ]);

  const quickDays = useMemo(() => {
    const base = new Date(todayKey + 'T12:00:00');
    const arr: { dateKey: string; top: string; day: string }[] = [];
    for (let i = 0; i < 10; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      arr.push({
        dateKey: toDateKey(d),
        top:
          i === 0
            ? 'Today'
            : i === 1
            ? 'Yest'
            : d.toLocaleDateString('en-US', { weekday: 'short' }),
        day: String(d.getDate()),
      });
    }
    return arr;
  }, [todayKey]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(calYear, calMonth, 1).getDay();
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: { day: number | null; dateKey: string | null; future: boolean }[] =
      [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, dateKey: null, future: false });
    }
    for (let day = 1; day <= totalDays; day++) {
      const key = toDateKey(new Date(calYear, calMonth, day));
      cells.push({
        day,
        dateKey: key,
        future: key > todayKey,
      });
    }
    return cells;
  }, [calYear, calMonth, todayKey]);

  const monthLabel = useMemo(() => {
    return new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [calYear, calMonth]);

  const openCalendarModal = () => {
    const target =
      filterMode === 'calendar_date'
        ? selectedDateKey
        : filterMode === 'yesterday'
        ? yesterdayKey
        : todayKey;
    const parts = target.split('-').map(Number);
    if (parts.length === 3) {
      setCalYear(parts[0]);
      setCalMonth(parts[1] - 1);
    }
    setCalendarOpen(true);
  };

  const netMonthlyProfit = Math.max(0, earningsMonthly - expensesMonth);

  return (
    <View style={{ gap: 12 }}>
      {/* Top 2 Summary Cards */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View
          style={{
            flex: 1,
            backgroundColor: OWNER_THEME.cardBg,
            borderRadius: 18,
            padding: 14,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderCard,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Droplets size={13} color={OWNER_THEME.primary} />
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 10.5,
                color: OWNER_THEME.primary,
              }}
            >
              DELIVERED TODAY
            </Text>
          </View>
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 20,
              color: OWNER_THEME.textBody,
              marginTop: 6,
            }}
          >
            {bottlesToday.toLocaleString()} Bottles
          </Text>
          <Text
            style={{
              fontFamily: 'Inter_400Regular',
              fontSize: 11,
              color: OWNER_THEME.textMuted,
              marginTop: 3,
            }}
          >
            {emptiesToday.toLocaleString()} empties collected
          </Text>
        </View>

        <View
          style={{
            flex: 1,
            backgroundColor: OWNER_THEME.cardBg,
            borderRadius: 18,
            padding: 14,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderCard,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <TrendingUp size={13} color={OWNER_THEME.primary} />
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 10.5,
                color: OWNER_THEME.primary,
              }}
            >
              MONTHLY DELIVERIES
            </Text>
          </View>
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 20,
              color: OWNER_THEME.textBody,
              marginTop: 6,
            }}
          >
            {bottlesMonth.toLocaleString()} Bottles
          </Text>
          <Text
            style={{
              fontFamily: 'Inter_400Regular',
              fontSize: 11,
              color: OWNER_THEME.textMuted,
              marginTop: 3,
            }}
          >
            Net Profit: Rs. {netMonthlyProfit.toLocaleString()}
          </Text>
        </View>
      </View>

      {/* Highlighted Earnings Card */}
      <LinearGradient
        colors={['#0369A1', '#0284C7', '#0EA5E9']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 22,
          padding: 17,
          shadowColor: '#0369A1',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.22,
          shadowRadius: 12,
          elevation: 5,
        }}
      >
        {/* Header & Amount */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            marginBottom: 12,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 11,
                letterSpacing: 0.5,
                color: '#BAE6FD',
              }}
            >
              {displayStats.heading}
            </Text>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 28,
                color: '#FFFFFF',
                marginTop: 3,
              }}
            >
              Rs. {displayStats.earnings.toLocaleString()}
            </Text>
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 12,
                color: '#E0F2FE',
                marginTop: 3,
              }}
            >
              {displayStats.sub} • {displayStats.bottles.toLocaleString()} bottles
            </Text>
          </View>
        </View>

        {/* Period & History Pills */}
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 6,
            marginBottom: 12,
          }}
        >
          {(
            [
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: 'weekly', label: 'Weekly' },
              { id: 'monthly', label: 'Monthly' },
            ] as const
          ).map((pill) => {
            const active = filterMode === pill.id;
            return (
              <TouchableOpacity
                key={pill.id}
                onPress={() => setFilterMode(pill.id)}
                activeOpacity={0.85}
                style={{
                  paddingHorizontal: 11,
                  paddingVertical: 6,
                  borderRadius: 10,
                  backgroundColor: active
                    ? '#FFFFFF'
                    : 'rgba(255, 255, 255, 0.16)',
                  borderWidth: 1,
                  borderColor: active
                    ? '#FFFFFF'
                    : 'rgba(255, 255, 255, 0.28)',
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 11,
                    color: active ? '#0369A1' : '#FFFFFF',
                  }}
                >
                  {pill.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            onPress={openCalendarModal}
            activeOpacity={0.85}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 10,
              backgroundColor:
                filterMode === 'calendar_date'
                  ? '#FFFFFF'
                  : 'rgba(255, 255, 255, 0.16)',
              borderWidth: 1,
              borderColor:
                filterMode === 'calendar_date'
                  ? '#FFFFFF'
                  : 'rgba(255, 255, 255, 0.28)',
              gap: 4,
            }}
          >
            <CalendarIcon
              size={12.5}
              color={filterMode === 'calendar_date' ? '#0369A1' : '#FFFFFF'}
            />
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 11,
                color: filterMode === 'calendar_date' ? '#0369A1' : '#FFFFFF',
              }}
            >
              {filterMode === 'calendar_date' ? selectedDateKey : 'Calendar'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setShowQuickDays((prev) => !prev)}
            activeOpacity={0.85}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 10,
              backgroundColor: showQuickDays
                ? '#FFFFFF'
                : 'rgba(255, 255, 255, 0.16)',
              borderWidth: 1,
              borderColor: showQuickDays
                ? '#FFFFFF'
                : 'rgba(255, 255, 255, 0.28)',
              gap: 3,
            }}
          >
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 11,
                color: showQuickDays ? '#0369A1' : '#FFFFFF',
              }}
            >
              Days
            </Text>
            {showQuickDays ? (
              <ChevronUp size={12.5} color="#0369A1" />
            ) : (
              <ChevronDown size={12.5} color="#FFFFFF" />
            )}
          </TouchableOpacity>
        </View>

        {/* Expandable Inline Day Strip */}
        {showQuickDays ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, marginBottom: 12 }}
          >
            {quickDays.map((d) => {
              const isSelected =
                (filterMode === 'today' && d.dateKey === todayKey) ||
                (filterMode === 'yesterday' && d.dateKey === yesterdayKey) ||
                (filterMode === 'calendar_date' &&
                  d.dateKey === selectedDateKey);

              return (
                <TouchableOpacity
                  key={d.dateKey}
                  onPress={() => {
                    setSelectedDateKey(d.dateKey);
                    setFilterMode('calendar_date');
                  }}
                  style={{
                    width: 50,
                    paddingVertical: 6,
                    borderRadius: 11,
                    alignItems: 'center',
                    backgroundColor: isSelected
                      ? '#FFFFFF'
                      : 'rgba(255, 255, 255, 0.14)',
                    borderWidth: 1,
                    borderColor: isSelected
                      ? '#FFFFFF'
                      : 'rgba(255, 255, 255, 0.25)',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Inter_500Medium',
                      fontSize: 10,
                      color: isSelected ? '#0284C7' : '#E0F2FE',
                    }}
                  >
                    {d.top}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 12.5,
                      color: isSelected ? '#0369A1' : '#FFFFFF',
                      marginTop: 1,
                    }}
                  >
                    {d.day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Cash vs Khata Split Footer */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: 'rgba(12, 74, 110, 0.34)',
            borderRadius: 12,
            paddingHorizontal: 13,
            paddingVertical: 9,
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.2)',
          }}
        >
          <Text
            style={{
              fontFamily: 'Inter_600SemiBold',
              fontSize: 12,
              color: '#FFFFFF',
            }}
          >
            Cash: Rs. {displayStats.cash.toLocaleString()}
          </Text>
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 12,
              color: '#BAE6FD',
            }}
          >
            Khata: Rs. {displayStats.khata.toLocaleString()}
          </Text>
        </View>
      </LinearGradient>

      {/* Calendar Modal */}
      <Modal
        visible={calendarOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCalendarOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 20,
              padding: 16,
              borderWidth: 1,
              borderColor: OWNER_THEME.borderCard,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 16,
                  color: OWNER_THEME.textBody,
                }}
              >
                Earnings History Calendar
              </Text>
              <TouchableOpacity
                onPress={() => setCalendarOpen(false)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: OWNER_THEME.rowBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={15} color={OWNER_THEME.textBody} />
              </TouchableOpacity>
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: OWNER_THEME.rowBg,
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
                <ChevronLeft size={18} color={OWNER_THEME.primary} />
              </TouchableOpacity>
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13.5,
                  color: OWNER_THEME.textBody,
                }}
              >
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
                <ChevronRight size={18} color={OWNER_THEME.primary} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', marginBottom: 6 }}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => (
                <View key={w} style={{ flex: 1, alignItems: 'center' }}>
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 10.5,
                      color: OWNER_THEME.textMuted,
                    }}
                  >
                    {w}
                  </Text>
                </View>
              ))}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {calendarCells.map((cell, i) => {
                if (!cell.day || !cell.dateKey) {
                  return (
                    <View
                      key={`blank-${i}`}
                      style={{ width: '14.28%', height: 42 }}
                    />
                  );
                }
                const active = cell.dateKey === selectedDateKey;
                const isToday = cell.dateKey === todayKey;

                return (
                  <TouchableOpacity
                    key={cell.dateKey}
                    disabled={cell.future}
                    onPress={() => {
                      setSelectedDateKey(cell.dateKey!);
                      setFilterMode('calendar_date');
                      setCalendarOpen(false);
                    }}
                    style={{
                      width: '14.28%',
                      height: 42,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 10,
                      backgroundColor: active
                        ? OWNER_THEME.primary
                        : isToday
                        ? OWNER_THEME.pillBlueBg
                        : 'transparent',
                      opacity: cell.future ? 0.3 : 1,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 12.5,
                        color: active
                          ? '#FFFFFF'
                          : isToday
                          ? OWNER_THEME.primary
                          : OWNER_THEME.textBody,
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
                borderTopColor: OWNER_THEME.borderCard,
              }}
            >
              <TouchableOpacity
                onPress={() => {
                  setSelectedDateKey(todayKey);
                  setFilterMode('today');
                  setCalendarOpen(false);
                }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <Check size={14} color={OWNER_THEME.primary} />
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 12,
                    color: OWNER_THEME.primary,
                  }}
                >
                  Today
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setCalendarOpen(false)}
                style={{
                  backgroundColor: OWNER_THEME.primaryDark,
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  borderRadius: 10,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 12,
                    color: '#FFFFFF',
                  }}
                >
                  Done
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}