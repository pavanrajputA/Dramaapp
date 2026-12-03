import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

// Icon paths copied from the design canvas (24×24 grid).
export type IconName =
  | 'play' | 'pause' | 'compass' | 'gift' | 'user' | 'plus' | 'check' | 'list' | 'share' | 'back' | 'chevronRight'
  | 'chevronUp' | 'lock' | 'close' | 'search' | 'resume' | 'adVideo' | 'bell' | 'heart' | 'apple' | 'google' | 'phone'
  | 'warning' | 'shield';

type Props = { name: IconName; size?: number; color?: string; strokeWidth?: number };

export function Icon({ name, size = 24, color = '#FFFFFF', strokeWidth = 2.2 }: Props) {
  const stroke = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const body = (() => {
    switch (name) {
      case 'play': return <Path d="M7 4v16l13-8z" fill={color} />;
      case 'pause': return (<><Rect x={6} y={4} width={4} height={16} rx={1.5} fill={color} /><Rect x={14} y={4} width={4} height={16} rx={1.5} fill={color} /></>);
      case 'compass': return (<><Circle cx={12} cy={12} r={9} {...stroke} /><Path d="M15.5 8.5l-2 5-5 2 2-5z" {...stroke} /></>);
      case 'gift': return (<><Rect x={3} y={9} width={18} height={12} rx={2} {...stroke} /><Path d="M12 9v12M2 9h20M12 9C10 5 6.5 5 6.5 7.2S10 9 12 9zM12 9c2-4 5.5-4 5.5-1.8S14 9 12 9z" {...stroke} /></>);
      case 'user': return (<><Circle cx={12} cy={8} r={4} {...stroke} /><Path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" {...stroke} /></>);
      case 'plus': return <Path d="M12 5v14M5 12h14" {...stroke} />;
      case 'check': return <Path d="M5 12.5l4.5 4.5L19 7.5" {...stroke} />;
      case 'list': return <Path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" {...stroke} />;
      case 'share': return <Path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7" {...stroke} />;
      case 'back': return <Path d="M15 5l-7 7 7 7" {...stroke} />;
      case 'chevronRight': return <Path d="M9 5l7 7-7 7" {...stroke} />;
      case 'chevronUp': return <Path d="M6 15l6-6 6 6" {...stroke} />;
      case 'lock': return <Path d="M6 11V8a6 6 0 0 1 12 0v3h1v11H5V11zm3 0h6V8a3 3 0 0 0-6 0z" fill={color} />;
      case 'close': return <Path d="M6 6l12 12M18 6L6 18" {...stroke} />;
      case 'search': return (<><Circle cx={11} cy={11} r={7} {...stroke} /><Path d="M20 20l-3.5-3.5" {...stroke} /></>);
      case 'resume': return <Path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" {...stroke} />;
      case 'adVideo': return (<><Rect x={3} y={5} width={18} height={14} rx={3} {...stroke} /><Path d="M10 9v6l5-3z" fill={color} /></>);
      case 'bell': return <Path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" {...stroke} />;
      case 'heart': return <Path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" {...stroke} />;
      case 'apple': return <Path d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.9-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7 2-1.1 2.8-2.3c.9-1.3 1.2-2.5 1.3-2.6-.1 0-2.5-1-2.5-3.8zM14.1 5.8c.6-.8 1.1-1.9 1-3-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.9 1.1.1 2.1-.5 2.7-1.3z" fill={color} />;
      case 'google': return (<><Path d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" fill="#4285F4" /><Path d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" fill="#34A853" /><Path d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z" fill="#FBBC05" /><Path d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6z" fill="#EA4335" /></>);
      case 'phone': return (<><Rect x={7} y={2} width={10} height={20} rx={2.5} {...stroke} /><Path d="M11 18h2" {...stroke} /></>);
      case 'warning': return <Path d="M12 3l10 18H2zM12 10v5M12 18h.01" {...stroke} />;
      case 'shield': return <Path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" {...stroke} />;
    }
  })();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      {body}
    </Svg>
  );
}
