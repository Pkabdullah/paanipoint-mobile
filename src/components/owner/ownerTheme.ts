export const OWNER_THEME = {
    bg: '#F8FAFC',
    cardBg: '#FFFFFF',
    inputBg: '#FFFFFF',
    rowBg: '#F8FAFC',
    pillBlueBg: '#E0F2FE',
    borderInput: '#CBD5E1',
    borderCard: '#E2E8F0',
    borderAccent: '#BAE6FD',
    primary: '#0284C7',
    primaryBright: '#0EA5E9',
    primaryDark: '#0369A1',
    textHeading: '#0369A1',
    textBody: '#0F172A',
    textMuted: '#64748B',
    gradient: ['#0EA5E9', '#0284C7', '#0369A1'] as const,
  };
  
  export function splitTimeAndPeriod(raw: string): { time: string; period: 'AM' | 'PM' } {
    const parts = (raw || '08:00 AM').trim().split(/\s+/);
    const period = parts[1]?.toUpperCase() === 'PM' ? 'PM' : 'AM';
    const time = parts[0] || '08:00';
    return { time, period };
  }
  
  export function joinTimeAndPeriod(time: string, period: 'AM' | 'PM'): string {
    return `${time.trim()} ${period}`;
  }