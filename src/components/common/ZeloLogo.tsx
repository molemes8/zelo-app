interface ZeloLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ZeloLogoProps['size']>, string> = {
  sm: 'h-10 w-10',
  md: 'h-14 w-14',
  lg: 'h-20 w-20',
};

export function ZeloLogo({ size = 'md', className = '' }: ZeloLogoProps) {
  return (
    <img
      src="/pwa-192x192.png"
      alt="Zelo"
      width={192}
      height={192}
      draggable={false}
      className={`${SIZE_CLASSES[size]} rounded-[22%] object-cover shrink-0 select-none ${className}`}
    />
  );
}
