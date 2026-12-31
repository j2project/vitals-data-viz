import { MARKS } from './marks';
import type { MarkName } from './marks';

/**
 * One icon family. 24 by 24 grid, one line weight, round ends, and one filled part (class "w").
 * The filled part is the thing to notice, and it takes its color from the context the icon sits in.
 */
const PATHS = {
  // actions
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.500L19 7.500" />,
  arrowRight: <path d="M4 12h15M13 6l6 6-6 6" />,
  arrowLeft: <path d="M20 12H5M11 6l-6 6 6 6" />,
  chevron: <path d="m6 9.500 6 6 6-6" />,
  external: (
    <path d="M10 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4M14 4h6v6M20 4l-9 9" />
  ),
  undo: <path d="M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H9" />,
  refresh: <path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400L20 9M20 4v5h-5" />,
  pause: (
    <>
      <circle className="w" cx="12" cy="12" r="9" />
      <path d="M9.800 9v6M14.200 9v6" />
    </>
  ),
  play: (
    <>
      <circle className="w" cx="12" cy="12" r="9" />
      <path d="M10.300 8.700v6.600l5-3.300z" />
    </>
  ),
  stop: (
    <>
      <path className="w" d="M8.300 3h7.400L21 8.300v7.400L15.700 21H8.300L3 15.700V8.300z" />
      <path d="M9 9h6v6H9z" />
    </>
  ),
  send: (
    <>
      <path className="w" d="M4 5.200 20.500 12 4 18.800l2-6.800z" />
      <path d="M6 12h7" />
    </>
  ),
  edit: (
    <>
      <path className="w" d="M15.500 5 19 8.500 9 18.500l-4.500 1 1-4.500z" />
      <path d="m13 7.500 3.500 3.500" />
    </>
  ),
  copy: (
    <>
      <rect className="w" x="8.500" y="8.500" width="11.500" height="12" rx="2" />
      <path d="M15.500 5.500v-.200A1.800 1.800 0 0 0 13.700 3.500H5.800A1.800 1.800 0 0 0 4 5.300v8.400a1.800 1.800 0 0 0 1.500 1.800" />
    </>
  ),
  keyboard: (
    <>
      <rect className="w" x="2.500" y="6" width="19" height="12" rx="2" />
      <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" />
    </>
  ),
  info: (
    <>
      <circle className="w" cx="12" cy="12" r="9" />
      <path d="M12 11v5.500M12 7.700h.01" />
    </>
  ),
  sun: (
    <>
      <circle className="w" cx="12" cy="12" r="4" />
      <path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400" />
    </>
  ),
  moon: (
    <path className="w" d="M20 14.200A8.300 8.300 0 0 1 9.800 4a8.300 8.300 0 1 0 10.200 10.200z" />
  ),
  code: (
    <>
      <rect className="w" x="3" y="4.500" width="18" height="15" rx="2.500" />
      <path d="m9.500 9.500-2.500 2.500 2.500 2.500M14.500 9.500 17 12l-2.500 2.500" />
    </>
  ),
  search: (
    <>
      <circle className="w" cx="10.500" cy="10.500" r="6.500" />
      <path d="m15.500 15.500 5 5" />
    </>
  ),

  // what a color means
  supported: (
    <>
      <path d="M12 21H6.500A2.500 2.500 0 0 1 4 18.500v-13A2.500 2.500 0 0 1 6.500 3H14l5 5v3M14 3v5h5M8 12h4M8 16h2" />
      <circle className="w" cx="17" cy="17" r="4.500" />
      <path d="m15.200 17.100 1.300 1.300 2.400-2.600" />
    </>
  ),
  lookCloser: (
    <>
      <circle className="w" cx="10.500" cy="10.500" r="7" />
      <path d="m15.700 15.700 5 5M8.700 8.800a1.900 1.900 0 1 1 2.700 1.700c-.6.300-.9.700-.9 1.300M10.500 14h.01" />
    </>
  ),
  yourTurn: (
    <>
      <circle className="w" cx="9.500" cy="7.500" r="4" />
      <path d="M3 20.500a6.500 6.500 0 0 1 9-6M19 12.500l2 2-5.500 5.500-2.500.500.500-2.500z" />
    </>
  ),
  stopped: (
    <>
      <path className="w" d="M8.300 3h7.400L21 8.300v7.400L15.700 21H8.300L3 15.700V8.300z" />
      <path d="M12 7.500v5.500M12 16.500h.01" />
    </>
  ),
  past: (
    <>
      <circle className="w" cx="12.500" cy="12" r="8" />
      <path d="M12.500 7.500V12l3 2M2.500 9.500l2 2.500 2.500-2" />
    </>
  ),

  // people and the assistant
  assistant: (
    <>
      <rect className="w" x="5" y="8" width="14" height="11" rx="3" />
      <path d="M12 8V4.500M12 4h.01M9.300 12.500v1M14.700 12.500v1M10 16.200h4M2.500 12v3M21.500 12v3" />
    </>
  ),
  member: (
    <>
      <circle className="w" cx="12" cy="8" r="4.500" />
      <path d="M4 20.500a8 8 0 0 1 16 0" />
    </>
  ),
  coordinator: (
    <>
      <circle className="w" cx="12" cy="9" r="4.500" />
      <path d="M5.500 10V8.500a6.500 6.500 0 0 1 13 0V10M5.500 8.500v3M18.500 8.500V11a3 3 0 0 1-3 3H14M4.500 21a7.500 7.500 0 0 1 15 0" />
    </>
  ),
  clinician: (
    <>
      <circle className="w" cx="12" cy="7" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0M8.500 14v3a2 2 0 0 0 4 0v-.500M15.500 14v2.500M15.500 18.500h.01" />
    </>
  ),
  handoff: (
    <>
      <rect className="w" x="6.500" y="3.500" width="11" height="9.500" rx="2" />
      <path d="M9.500 7h5M9.500 9.800h3M3 17.500h17M16.500 14l3.500 3.500-3.500 3.500" />
    </>
  ),
  team: (
    <>
      <circle className="w" cx="8.500" cy="8" r="3.500" />
      <path d="M2.500 19a6 6 0 0 1 12 0M15.500 4.800a3.500 3.500 0 0 1 0 6.400M17.500 13.700a6 6 0 0 1 4 5.300" />
    </>
  ),

  // talking and trust
  chat: (
    <>
      <path
        className="w"
        d="M5.500 4h13A2.500 2.500 0 0 1 21 6.500v8a2.500 2.500 0 0 1-2.500 2.500H11l-5 4v-4h-.500A2.500 2.500 0 0 1 3 14.500v-8A2.500 2.500 0 0 1 5.500 4z"
      />
      <path d="M7.500 9h9M7.500 12.500h5" />
    </>
  ),
  quote: (
    <>
      <path
        className="w"
        d="M4 7h6v6.500A4.500 4.500 0 0 1 5.500 18M14 7h6v6.500a4.500 4.500 0 0 1-4.500 4.500"
      />
      <path d="M4 7v6h6M14 7v6h6" />
    </>
  ),
  question: (
    <>
      <circle className="w" cx="12" cy="12" r="9" strokeDasharray="3.200 2.450" />
      <path d="M9.700 9.700a2.400 2.400 0 1 1 3.500 2.100c-.8.400-1.200.900-1.200 1.700M12 16.500h.01" />
    </>
  ),
  consent: (
    <>
      <path
        className="w"
        d="M12 2.800 19.500 5.500v6c0 5-3 8-7.500 9.700-4.500-1.700-7.500-4.700-7.500-9.700v-6z"
      />
      <path d="m8.700 12 2.300 2.300 4.300-4.600" />
    </>
  ),
  phone: (
    <path
      className="w"
      d="M5 3.500h3.500l1.700 4.500-2.200 1.700a12 12 0 0 0 6.300 6.300l1.700-2.200 4.500 1.700V19a2 2 0 0 1-2.200 2A16.500 16.500 0 0 1 3 5.700 2 2 0 0 1 5 3.500z"
    />
  ),
  emergency: (
    <>
      <path
        className="w"
        d="M12 20.500S3.500 15.500 3.500 9.300A4.600 4.600 0 0 1 12 6.800a4.600 4.600 0 0 1 8.500 2.500c0 6.200-8.500 11.200-8.500 11.200z"
      />
      <path d="M12 9.500v4M12 16h.01" />
    </>
  ),
  history: (
    <>
      <circle className="w" cx="13" cy="12" r="7.500" />
      <path d="M13 8v4l2.500 1.700M2.500 7h4M2.500 12h2M2.500 17h4" />
    </>
  ),

  // money and claims
  bill: (
    <>
      <path
        className="w"
        d="M5 3h14v18l-2.300-1.600L14.300 21 12 19.400 9.700 21l-2.400-1.600L5 21z"
      />
      <path d="M14.500 8.500C14 7.500 13 7.200 12 7.200c-1.400 0-2.400.7-2.400 1.800 0 2.600 5 1.300 5 4 0 1.200-1.100 2-2.600 2-1.200 0-2.200-.5-2.700-1.500M12 6v1.200M12 15v1.200" />
    </>
  ),
  claim: (
    <>
      <path d="M6.500 3H14l5 5v10.500a2.500 2.500 0 0 1-2.500 2.500h-10A2.500 2.500 0 0 1 4 18.500v-13A2.500 2.500 0 0 1 6.500 3zM14 3v5h5" />
      <rect className="w" x="7.500" y="11" width="8" height="6.500" rx="1" />
      <path d="M7.500 14.200h8M12.500 11v6.500" />
    </>
  ),
  duplicate: (
    <>
      <rect x="3.500" y="3.500" width="11" height="13" rx="2" />
      <rect className="w" x="9.500" y="7.500" width="11" height="13" rx="2" />
      <path d="M12.500 12h5M12.500 15.500h5" />
    </>
  ),
  units: (
    <>
      <rect className="w" x="4" y="14.500" width="16" height="5" rx="1.500" />
      <rect x="4" y="9.500" width="16" height="5" rx="1.500" />
      <rect x="4" y="4.500" width="16" height="5" rx="1.500" strokeDasharray="2.500 2.200" />
    </>
  ),
  missing: (
    <>
      <path
        className="w"
        d="M6.500 3H14l5 5v10.500a2.500 2.500 0 0 1-2.500 2.500h-10A2.500 2.500 0 0 1 4 18.500v-13A2.500 2.500 0 0 1 6.500 3z"
        strokeDasharray="3 2.500"
      />
      <path d="M9.300 11.300a2.300 2.300 0 1 1 3.300 2c-.7.400-1.100.900-1.100 1.600M11.500 18h.01" />
    </>
  ),
  scale: (
    <>
      <path d="M12 3.500V20M7.500 20h9M5 6.500l7-1.500 7 1.500" />
      <path
        className="w"
        d="M5 6.500 2.300 13a2.800 2.800 0 0 0 5.400 0zM19 6.500 16.300 13a2.800 2.800 0 0 0 5.400 0z"
      />
    </>
  ),

  // the chart
  record: (
    <>
      <path d="M16 4.500h1.500A2.500 2.500 0 0 1 20 7v11.500a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 18.500V7a2.500 2.500 0 0 1 2.500-2.500H8" />
      <rect className="w" x="8" y="2.500" width="8" height="4" rx="1.300" />
      <path d="M7 13.500h2.500l1.500-3 2.300 6 1.500-3H17" />
    </>
  ),
  pill: (
    <>
      <path className="w" d="M12 5.200 5.200 12a4.800 4.800 0 0 0 6.800 6.800L18.800 12" />
      <path d="M5.200 12 12 5.200a4.800 4.800 0 0 1 6.800 6.800L12 18.800A4.800 4.800 0 0 1 5.200 12zM8.600 8.600l6.800 6.800" />
    </>
  ),
  lab: (
    <>
      <path className="w" d="M7.300 13h9.400l2.600 5a2 2 0 0 1-1.800 3h-11a2 2 0 0 1-1.800-3z" />
      <path d="M9 3h6M10 3v5.500L4.700 18a2 2 0 0 0 1.800 3h11a2 2 0 0 0 1.800-3L14 8.500V3" />
    </>
  ),
  allergy: (
    <>
      <circle className="w" cx="12" cy="12" r="3" />
      <path d="M12 9a3 3 0 1 1 2.600 1.500A3 3 0 1 1 14.600 13.500 3 3 0 1 1 12 15a3 3 0 1 1-2.600-1.500A3 3 0 1 1 9.400 10.500 3 3 0 1 1 12 9z" />
    </>
  ),
  visit: (
    <>
      <rect x="3.500" y="5" width="17" height="15.500" rx="2.500" />
      <path d="M3.500 9.500h17M8 3v3.500M16 3v3.500" />
      <circle className="w" cx="12" cy="13.500" r="1.700" />
      <path d="M8.800 18a3.200 3.200 0 0 1 6.400 0" />
    </>
  ),
  note: (
    <>
      <path
        className="w"
        d="M5.500 3.500h13a2 2 0 0 1 2 2V14l-6.500 6.500H5.500a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2z"
      />
      <path d="M20.500 14H16a2 2 0 0 0-2 2v4.500M7.500 8.500h9M7.500 12h5" />
    </>
  ),
  conflict: (
    <>
      <path className="w" d="M3.500 5.500h8v13h-8z" />
      <path d="M12.500 5.500h8v13h-8zM6 9.500h3M6 13h3M15 11.200h3M10 21.500l4-19" />
    </>
  ),
  heart: (
    <>
      <path
        className="w"
        d="M12 20.500S3.500 15.500 3.500 9.300A4.600 4.600 0 0 1 12 6.800a4.600 4.600 0 0 1 8.500 2.500c0 6.200-8.500 11.200-8.500 11.200z"
      />
      <path d="M4 12h4l1.500-2.500 2.500 5 1.500-2.500H20" />
    </>
  ),
  condition: (
    <>
      <path d="M5 3v6a5 5 0 0 0 10 0V3M3.500 3H6M14 3h2.500M10 14v2.500a4.500 4.500 0 0 0 9 0V14" />
      <circle className="w" cx="19" cy="12" r="2" />
    </>
  ),

  // agents and operations
  agents: (
    <>
      <rect className="w" x="9" y="3" width="6" height="6" rx="1.700" />
      <rect x="3" y="15" width="6" height="6" rx="1.700" />
      <rect x="15" y="15" width="6" height="6" rx="1.700" />
      <path d="M12 9v3M6 15v-1.500A1.500 1.500 0 0 1 7.500 12h9a1.500 1.500 0 0 1 1.500 1.500V15" />
    </>
  ),
  inbox: (
    <>
      <path
        className="w"
        d="M3.500 13H8l1.500 2.500h5L16 13h4.500v5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"
      />
      <path d="m3.500 13 2.700-7.300A2 2 0 0 1 8 4.500h8a2 2 0 0 1 1.800 1.200L20.500 13" />
    </>
  ),
  gauge: (
    <>
      <path className="w" d="M3.500 17a8.500 8.500 0 1 1 17 0z" />
      <path d="m12 17 3.700-5M7 13.500h.01M9.500 10.500h.01" />
    </>
  ),
  running: (
    <>
      <circle className="w" cx="12" cy="12" r="3" />
      <path d="M12 3a9 9 0 0 1 9 9M12 21a9 9 0 0 1-9-9M21 12l-2-1.500M21 12l1.500-2M3 12l2 1.500M3 12l-1.500 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.500" y="5" width="17" height="15.500" rx="2.500" />
      <path d="M3.500 9.500h17M8 3v3.500M16 3v3.500" />
      <rect className="w" x="12.500" y="13" width="4.500" height="4" rx="1" />
    </>
  ),
  letter: (
    <>
      <rect className="w" x="3" y="5" width="18" height="14" rx="2.500" />
      <path d="m3.500 7.500 8.500 6 8.500-6" />
    </>
  ),
  waiting: (
    <>
      <path className="w" d="M12 12 7 17.500V21h10v-3.500z" />
      <path d="M6 3h12M6 21h12M7 3v3.500L12 12l5-5.500V3M12 12l-5 5.500V21M12 12l5 5.500V21" />
    </>
  ),
  bell: (
    <>
      <path className="w" d="M6 10a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 15 6 10z" />
      <path d="M10 20a2.200 2.200 0 0 0 4 0" />
    </>
  ),
  flag: (
    <>
      <path className="w" d="M6 4.500c4-2 7 2 12 0v9c-5 2-8-2-12 0z" />
      <path d="M6 3v18" />
    </>
  ),
  filter: (
    <>
      <path className="w" d="M4 5h16l-6 7.500V19l-4 1.500v-8z" />
    </>
  ),
  route: (
    <>
      <circle className="w" cx="6" cy="18" r="3" />
      <circle cx="18" cy="6" r="3" />
      <path
        d="M9 18h6a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h6"
        transform="translate(0 .500)"
      />
    </>
  ),

  // the system itself
  blocks: (
    <>
      <rect className="w" x="3.500" y="3.500" width="7.500" height="7.500" rx="2" />
      <rect x="13" y="3.500" width="7.500" height="7.500" rx="2" />
      <rect x="3.500" y="13" width="7.500" height="7.500" rx="2" />
      <path d="M16.750 13.500v6.500M13.500 16.750H20" />
    </>
  ),
  swatches: (
    <>
      <path className="w" d="M4 4h6v13.500a3 3 0 0 1-6 0z" />
      <path d="m10 8 4-4 4.200 4.200L8.800 20M14.500 12H20v8.500H7M7 17.500h.01" />
    </>
  ),
  access: (
    <>
      <circle className="w" cx="12" cy="12" r="9.300" />
      <path d="M12 7h.01M7.500 10c3 1 6 1 9 0M12 10.700v3L9.700 18M12 13.700l2.300 4.300" />
    </>
  ),
  states: (
    <>
      <circle cx="6.500" cy="12" r="3.500" />
      <path className="w" d="M14 8.500h3.500a3.500 3.500 0 0 1 0 7H14z" />
      <path d="M10 12h4" />
    </>
  ),
} as const;

export type IconName = keyof typeof PATHS;
export const ICON_NAMES = Object.keys(PATHS) as IconName[];

export interface IconProps {
  name: IconName;
  size?: 's' | 'm' | 'l';
  /** Give a label only when no words beside the icon say the same thing. */
  label?: string;
  className?: string;
}

export function Icon({ name, size = 'm', label, className = '' }: IconProps) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <svg
      className={`j-icon ${className}`}
      data-size={size}
      viewBox="0 0 24 24"
      focusable="false"
      {...a11y}
    >
      {PATHS[name]}
    </svg>
  );
}

/** The app's mark. The browser tab icon is made from the same drawing. */
export function BrandMark({ name }: { name: MarkName }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="14"
        fill="var(--p-navy-950)"
        stroke="var(--border-chapter)"
        strokeWidth="2"
      />
      <g dangerouslySetInnerHTML={{ __html: MARKS[name] }} />
    </svg>
  );
}
