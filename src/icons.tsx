import type { CSSProperties, ReactNode } from 'react'

export type IconName =
  | 'search'
  | 'pin'
  | 'chevron-down'
  | 'arrow-right'
  | 'arrow-left'
  | 'plus'
  | 'minus'
  | 'x'
  | 'bag'
  | 'upload'
  | 'shield'
  | 'clock'
  | 'star'
  | 'check'
  | 'bike'
  | 'store'
  | 'user'
  | 'bell'
  | 'menu'
  | 'package'
  | 'trend'
  | 'alert'
  | 'file'
  | 'card'
  | 'wallet'
  | 'cash'
  | 'refresh'
  | 'power'
  | 'route'
  | 'home'
  | 'message'
  | 'download'
  | 'sliders'
  | 'calendar'
  | 'verified'
  | 'thermometer'
  | 'capsule'
  | 'droplet'
  | 'heart'
  | 'leaf'
  | 'baby'
  | 'sun'
  | 'moon'

const paths: Record<IconName, ReactNode> = {
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </>
  ),
  'chevron-down': <path d="M6 9l6 6 6-6" />,
  'arrow-right': <path d="M4 12h16M13 5l7 7-7 7" />,
  'arrow-left': <path d="M20 12H4M11 5l-7 7 7 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  bag: (
    <>
      <path d="M6 8h12l-1 12H7L6 8z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V4" />
      <path d="M7 9l5-5 5 5" />
      <path d="M4 20h16" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l7 3v6c0 4.4-3 7.5-7 9-4-1.5-7-4.6-7-9V6l7-3z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  star: (
    <path
      d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5z"
      fill="currentColor"
      stroke="none"
    />
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  bike: (
    <>
      <circle cx="5.5" cy="17" r="3.5" />
      <circle cx="18.5" cy="17" r="3.5" />
      <path d="M5.5 17l4-8h3l3 8h3M9.5 9h5" />
    </>
  ),
  store: (
    <>
      <path d="M4 10v10h16V10" />
      <path d="M3 10l2-6h14l2 6" />
      <path d="M9 20v-6h6v6M3 10h18" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.5-6 8-6s8 2 8 6" />
    </>
  ),
  bell: (
    <>
      <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  package: (
    <>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
      <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
    </>
  ),
  trend: (
    <>
      <path d="M4 17l6-6 4 4 6-8" />
      <path d="M16 7h4v4" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4l9 16H3L12 4z" />
      <path d="M12 10v4" />
      <circle cx="12" cy="17" r=".6" fill="currentColor" />
    </>
  ),
  file: (
    <>
      <path d="M6 3h8l4 4v14H6V3z" />
      <path d="M14 3v4h4M9 12h6M9 16h6" />
    </>
  ),
  card: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M3 10h18" />
    </>
  ),
  wallet: (
    <>
      <path d="M4 7h16v12H4z" />
      <path d="M4 7V5h13l3 2" />
      <path d="M15 12h5" />
    </>
  ),
  cash: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="3" />
      <path d="M6 10v4M18 10v4" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 1 0-2 6" />
      <path d="M20 5v6h-6" />
    </>
  ),
  power: (
    <>
      <path d="M12 4v7" />
      <path d="M7 7a7 7 0 1 0 10 0" />
    </>
  ),
  route: (
    <>
      <circle cx="6" cy="5" r="2" />
      <circle cx="18" cy="19" r="2" />
      <path d="M8 5h6a4 4 0 0 1 0 8H9a3 3 0 0 0 0 6h7" />
    </>
  ),
  home: <path d="M4 11l8-7 8 7v9h-6v-6h-4v6H4v-9z" />,
  message: <path d="M4 5h16v11H9l-5 4V5z" />,
  download: (
    <>
      <path d="M12 4v10M7 10l5 5 5-5M4 20h16" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h10M18 7h2M14 5v4M4 17h4M12 17h8M10 15v4" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 10h18" />
    </>
  ),
  verified: (
    <>
      <path d="M12 3l2.2 1.6 2.7-.2 1 2.5 2.4 1.3-.6 2.6.6 2.6-2.4 1.3-1 2.5-2.7-.2L12 21l-2.2-1.6-2.7.2-1-2.5-2.4-1.3.6-2.6-.6-2.6 2.4-1.3 1-2.5 2.7.2L12 3z" />
      <path d="M8.5 12l2.3 2.3 4.7-4.6" />
    </>
  ),
  thermometer: (
    <>
      <path d="M10 4a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0V4z" />
      <path d="M12 9v5" />
    </>
  ),
  capsule: (
    <>
      <rect
        x="3.8"
        y="8"
        width="16.4"
        height="8"
        rx="4"
        transform="rotate(-45 12 12)"
      />
      <path d="M8.4 8.4l7.2 7.2" />
    </>
  ),
  droplet: <path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" />,
  heart: (
    <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />
  ),
  leaf: (
    <>
      <path d="M20 4C10 4 5 9 5 15c0 3 2 5 5 5 6 0 10-7 10-16z" />
      <path d="M5 20c2-6 6-9 10-11" />
    </>
  ),
  baby: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M6 21c0-4 2.5-6 6-6s6 2 6 6" />
      <path d="M10.5 7.5h.01M13.5 7.5h.01" strokeWidth="2.4" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />,
}

export const ICON_NAMES = Object.keys(paths) as IconName[]

interface IconProps {
  name: IconName
  size?: number
  strokeWidth?: number
  className?: string
  style?: CSSProperties
}

export function Icon({
  name,
  size = 18,
  strokeWidth = 1.8,
  className,
  style,
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      style={style}
    >
      {paths[name]}
    </svg>
  )
}

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="mark-bg" x="1" y="1" width="30" height="30" rx="9" />
      <path
        className="mark-plus"
        d="M16 9.5v13M9.5 16h6.6"
        fill="none"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        className="mark-swift"
        d="M19.3 16h5"
        fill="none"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function Logo({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className={`logo${inverse ? ' logo--inverse' : ''}`}>
      <LogoMark size={30} />
      <span className="logo-word">medswift</span>
    </span>
  )
}
