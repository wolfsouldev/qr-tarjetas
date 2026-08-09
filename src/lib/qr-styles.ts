import { QrStyleId } from '@/src/types';
export interface QrPreset { id: QrStyleId; name: string; foreground: string; background: string; accent: string; }
export const QR_PRESETS: QrPreset[] = [
  { id: 'azul', name: 'Océano', foreground: '#082F49', background: '#F0F9FF', accent: '#0EA5E9' },
  { id: 'menta', name: 'Menta', foreground: '#064E3B', background: '#ECFDF5', accent: '#10B981' },
  { id: 'noche', name: 'Noche', foreground: '#F8FAFC', background: '#0F172A', accent: '#8B5CF6' },
  { id: 'coral', name: 'Coral', foreground: '#4C0519', background: '#FFF1F2', accent: '#FB7185' },
  { id: 'violeta', name: 'Violeta', foreground: '#2E1065', background: '#F5F3FF', accent: '#8B5CF6' },
  { id: 'oro', name: 'Ámbar', foreground: '#451A03', background: '#FFFBEB', accent: '#F59E0B' },
  { id: 'bosque', name: 'Bosque', foreground: '#143C2B', background: '#F0FDF4', accent: '#22C55E' },
  { id: 'cielo', name: 'Cielo', foreground: '#172554', background: '#EFF6FF', accent: '#3B82F6' },
];
export const getPreset = (id?: QrStyleId) => QR_PRESETS.find((item) => item.id === id) ?? QR_PRESETS[0];
const channel = (hex: string, offset: number) => parseInt(hex.slice(offset, offset + 2), 16) / 255;
const luminance = (hex: string) => { const normalized = hex.replace('#', ''); if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return null; const values = [channel(normalized, 0), channel(normalized, 2), channel(normalized, 4)].map((v) => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2]; };
export function hasSafeContrast(foreground: string, background: string) { const a = luminance(foreground); const b = luminance(background); if (a === null || b === null) return false; return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5; }
