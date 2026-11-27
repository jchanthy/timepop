import React, { useState } from 'react';
import { getAvatarById } from '../lib/rewardsCatalog';

interface AvatarBadgeProps {
  avatarId: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarBadgeProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-sm',
  md: 'w-12 h-12 text-base',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-20 h-20 text-xl',
};

export function AvatarBadge({ avatarId, size = 'md', className = '' }: AvatarBadgeProps) {
  const [imgError, setImgError] = useState(false);
  const avatar = getAvatarById(avatarId);

  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 ring-2 ${avatar.ringStyle} ${SIZE_CLASSES[size]} ${avatar.fallbackBg} flex items-center justify-center font-display font-bold select-none ${className}`}
      title={avatar.name}
    >
      {!imgError ? (
        <img
          src={avatar.image}
          alt={avatar.name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{avatar.fallbackInitial}</span>
      )}
    </div>
  );
}
