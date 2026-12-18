import type { ReactNode } from 'react';

type IconProps = { size?: number; className?: string };
function SymbolFrame({ size = 22, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export function HomeIcon(props: IconProps) {
  return (
    <SymbolFrame {...props}>
      <path
        fill="currentColor"
        fillOpacity=".12"
        d="M3 10.3c0-1 .4-1.8 1.2-2.4l6-4.8a3 3 0 0 1 3.6 0l6 4.8c.8.6 1.2 1.4 1.2 2.4V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"
      />
      <path d="M9.3 21v-5.2a2.7 2.7 0 1 1 5.4 0V21" />
    </SymbolFrame>
  );
}

export function TrendIcon(props: IconProps) {
  return (
    <SymbolFrame {...props}>
      <path d="m3 11 5.6-5 4.7 3L20.5 3M16 3h4.5v4.5" />
      <path strokeWidth="3.2" d="M4.5 16v4M12 14v6M19.5 12v8" />
    </SymbolFrame>
  );
}

export function MealIcon(props: IconProps) {
  return (
    <SymbolFrame {...props}>
      <path d="M7.5 7.7c-1.9-2 1.1-2.6 0-4.5M12 7.7c-1.9-2 1.1-2.6 0-5.2M16.5 7.7c-1.9-2 1.1-2.6 0-4.5" />
      <path fill="currentColor" fillOpacity=".12" d="M2.5 11.4q9.5 1.6 19 0a9.6 9.6 0 0 1-19 0Z" />
      <path d="M8 21h8" />
    </SymbolFrame>
  );
}

export function TrainingIcon(props: IconProps) {
  return (
    <SymbolFrame {...props}>
      <g transform="rotate(-40 12 12)">
        <path d="M7 12h10M.5 10.5v3M23.5 10.5v3" />
        <g fill="currentColor" fillOpacity=".14">
          <rect x="3" y="5" width="4.3" height="14" rx="1.7" />
          <rect x="16.7" y="5" width="4.3" height="14" rx="1.7" />
        </g>
      </g>
    </SymbolFrame>
  );
}

export function BodyScaleIcon(props: IconProps) {
  return (
    <SymbolFrame {...props}>
      <rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="currentColor" fillOpacity=".12" />
      <path d="M6.3 8.5a9 9 0 0 1 11.4 0M12 12l2-3M7.5 16.5v.5M16.5 16.5v.5" />
    </SymbolFrame>
  );
}
