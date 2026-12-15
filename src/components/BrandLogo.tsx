import { useState } from 'react';

export type BrandLogoVariant = 'sidebar' | 'topbar' | 'hero' | 'login' | 'footer';

interface BrandLogoProps {
  variant?: BrandLogoVariant;
  active?: boolean;
  showOrbit?: boolean;
  showGlow?: boolean;
  showSheen?: boolean;
  showFloat?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<BrandLogoVariant, string> = {
  sidebar: 'w-11 h-11',
  topbar: 'w-8 h-8 sainiwalaa-logo-shell--compact',
  hero: 'w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 sainiwalaa-logo-shell--hero',
  login: 'w-14 h-14 sm:w-16 sm:h-16',
  footer: 'w-8 h-8 sm:w-9 sm:h-9 sainiwalaa-logo-shell--compact',
};

const PIXEL_DIMS: Record<BrandLogoVariant, number> = {
  sidebar: 44,
  topbar: 32,
  hero: 112,
  login: 64,
  footer: 36,
};

export function BrandLogo({
  variant = 'sidebar',
  active = false,
  showOrbit = true,
  showGlow = true,
  showSheen = true,
  showFloat = true,
  className = '',
}: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const px = PIXEL_DIMS[variant];

  return (
    <span
      className={`sainiwalaa-logo-shell shrink-0 select-none ${SIZE_CLASSES[variant]} ${className}`}
    >
      {showGlow && (
        <span
          aria-hidden="true"
          className={`sainiwalaa-logo-glow ${active ? 'sainiwalaa-logo-glow--active' : ''}`}
        />
      )}

      {showOrbit && (
        <span
          aria-hidden="true"
          className={`sainiwalaa-logo-orbit ${active ? 'sainiwalaa-logo-orbit--active' : ''}`}
        />
      )}

      <span
        className={`relative block w-full h-full rounded-[22%] overflow-hidden ${
          showFloat ? 'sainiwalaa-logo-float-3d' : ''
        } ${showSheen ? 'sainiwalaa-logo-sheen' : ''}`}
      >
        {!imgFailed ? (
          <picture className="block w-full h-full">
            <source srcSet="/assets/sainiwalaa-logo-512.webp" type="image/webp" />
            <img
              src="/assets/sainiwalaa-logo-512.png"
              alt="SAINIWALAA Music Video Studio official logo"
              width={px}
              height={px}
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-contain block"
            />
          </picture>
        ) : (
          <span className="flex w-full h-full items-center justify-center bg-[#091845] border-2 border-amber-400 text-amber-300 font-display font-bold text-xs tracking-wide">
            SW
          </span>
        )}
      </span>
    </span>
  );
}
