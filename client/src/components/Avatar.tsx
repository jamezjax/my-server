import { Crown } from 'lucide-react';
import { getInitials } from '../utils/identity';

interface AvatarProps {
  name: string;
  color: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  isHost?: boolean;
  online?: boolean;
  isSpeaking?: boolean;
}

const SIZE_CLASSES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-lg',
};

export default function Avatar({
  name,
  color,
  size = 'md',
  isHost = false,
  online,
  isSpeaking = false,
}: AvatarProps) {
  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={`${SIZE_CLASSES[size]} flex items-center justify-center rounded-full font-bold text-white shadow-inner transition-all duration-200 ${
          isSpeaking ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#0b111d]' : 'ring-1 ring-white/15'
        }`}
        style={{ backgroundColor: color || '#10b981' }}
      >
        {getInitials(name)}
      </div>

      {isHost && (
        <span
          title="Room Host"
          className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow ring-2 ring-[#0b111d]"
        >
          <Crown className="h-2.5 w-2.5 stroke-[2.5]" />
        </span>
      )}

      {typeof online === 'boolean' && (
        <span
          title={online ? 'Online' : 'Reconnecting'}
          className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#0b111d] ${
            online ? 'bg-emerald-400' : 'bg-amber-400'
          }`}
        />
      )}
    </div>
  );
}
