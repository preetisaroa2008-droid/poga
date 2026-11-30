// Icons.tsx
// Small line icons, drawn by hand so the app doesn't need an icon library.

import Svg, { Circle, Path, Rect } from 'react-native-svg';

type IconProps = { size?: number; color?: string };

export function MicIcon({ size = 28, color = '#1E1236' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill={color} />
      <Path d="M5 11a7 7 0 0 0 14 0M12 18v3.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function StopIcon({ size = 24, color = '#1E1236' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="6" y="6" width="12" height="12" rx="3.5" fill={color} />
    </Svg>
  );
}

export function PauseIcon({ size = 24, color = '#1E1236' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="6" y="5" width="4.2" height="14" rx="1.6" fill={color} />
      <Rect x="13.8" y="5" width="4.2" height="14" rx="1.6" fill={color} />
    </Svg>
  );
}

export function KeyboardIcon({ size = 22, color = '#F5F0FF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="2.5" y="6" width="19" height="12" rx="3" stroke={color} strokeWidth={1.7} />
      <Path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M8 14h8" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

export function SpeakerIcon({ size = 20, color = '#F5F0FF', muted = false }: IconProps & { muted?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill={color} />
      {muted ? (
        <Path d="M16 9.5l5 5M21 9.5l-5 5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      ) : (
        <Path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      )}
    </Svg>
  );
}

export function TalkTabIcon({ size = 24, color = '#F5F0FF' }: IconProps) {
  // a little blob face
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 3.5c4.7 0 8 3.4 8 8.2 0 4.6-3.4 8.3-8 8.3s-8-3.7-8-8.3c0-4.8 3.3-8.2 8-8.2z" stroke={color} strokeWidth={1.8} />
      <Circle cx="9.3" cy="11" r="1.2" fill={color} />
      <Circle cx="14.7" cy="11" r="1.2" fill={color} />
      <Path d="M9.8 14.4c1.3 1 3.1 1 4.4 0" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

export function JournalTabIcon({ size = 24, color = '#F5F0FF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 3.5h10.5a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a1.5 1.5 0 0 1-1.5-1.5v-14A1.5 1.5 0 0 1 6 3.5z" stroke={color} strokeWidth={1.8} />
      <Path d="M8.5 8h6M8.5 11.5h6M8.5 15h3.5" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

export function MoodsTabIcon({ size = 24, color = '#F5F0FF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3.5 16.5c2.2 0 2.8-6 5-6s2.6 4 4.8 4 2.6-8 4.8-8 2 3 2.4 3" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M3.5 20.5h17" stroke={color} strokeWidth={1.6} strokeLinecap="round" opacity={0.5} />
    </Svg>
  );
}

export function HeartLineIcon({ size = 14, color = '#A9A1C9' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 20s-7-4.3-9-8.6C1.6 8.2 3.6 4.5 7 4.5c2 0 3.4 1.1 5 2.9 1.6-1.8 3-2.9 5-2.9 3.4 0 5.4 3.7 4 6.9C19 15.7 12 20 12 20z" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

export function CloseIcon({ size = 20, color = '#F5F0FF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 6l12 12M18 6L6 18" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function PhoneIcon({ size = 18, color = '#1E1236' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6.6 3.5l2.6.4 1.3 4-1.9 1.6a12 12 0 0 0 5.9 5.9l1.6-1.9 4 1.3.4 2.6c.1 1-.7 1.9-1.7 2A16.5 16.5 0 0 1 4.6 5.2c.1-1 1-1.8 2-1.7z" fill={color} />
    </Svg>
  );
}

export function SendIcon({ size = 20, color = '#1E1236' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 19V5M6 11l6-6 6 6" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function PlansTabIcon({ size = 24, color = '#F5F0FF' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3.5" y="5" width="17" height="15.5" rx="3" stroke={color} strokeWidth={1.8} />
      <Path d="M3.5 10h17M8 3v4M16 3v4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M9 15l2 2 4-4" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
