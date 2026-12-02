import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  badge?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  compact = false,
  badge,
  size = 'md',
}) => {
  if (compact) {
    return (
      <span className="inline-flex items-center justify-center shrink-0 select-none">
        <svg
          width="26"
          height="26"
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="CatalogX"
        >
          <path
            d="M22.5 9.5C20.7 7.6 18.2 6.5 15.5 6.5C10.25 6.5 6 10.75 6 16C6 21.25 10.25 25.5 15.5 25.5C18.2 25.5 20.7 24.4 22.5 22.5"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="square"
          />
          <path
            d="M4 13C5.2 7.5 10.2 3.5 16 3.5"
            stroke="#FF3D00"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M12.5 15.5H19.5L20.5 21.5H11.5L12.5 15.5Z"
            fill="#FF3D00"
          />
          <path
            d="M14 15.5V14.2C14 13.1 14.9 12.2 16 12.2C17.1 12.2 18 13.1 18 14.2V15.5"
            stroke="#FF3D00"
            strokeWidth="1.6"
          />
        </svg>
      </span>
    );
  }

  const heightClass =
    size === 'lg'
      ? 'h-9 sm:h-10'
      : size === 'sm'
        ? 'h-6 sm:h-7'
        : 'h-7 sm:h-8';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      {/* Black logo shown on white/light background */}
      <img
        src="/logo-light.png"
        alt="CatalogX"
        className={`brand-logo-light ${heightClass} w-auto object-contain block`}
      />
      {/* White logo shown on black/dark background */}
      <img
        src="/logo-dark.png"
        alt="CatalogX"
        className={`brand-logo-dark ${heightClass} w-auto object-contain block`}
      />

      {badge && (
        <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground border border-border px-1.5 py-0.5 leading-none">
          {badge}
        </span>
      )}
    </span>
  );
};
