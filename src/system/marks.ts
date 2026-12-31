/**
 * One mark per app, drawn on the same dark tile with the same teal part.
 * The header and the browser tab icon both come from here, so they can't drift apart.
 * Plain strings, so scripts/brand-apps.mjs can turn them into icon files.
 */
const NAVY = '#0b141b';
const TEAL = '#2fb3a3';
const line = `fill="none" stroke="${NAVY}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"`;

export const MARKS = {
  'healthcare-ai-components': `<rect x="12" y="12" width="18" height="18" rx="5" fill="${TEAL}"/><rect x="34" y="12" width="18" height="18" rx="5" fill="${TEAL}"/><rect x="12" y="34" width="18" height="18" rx="5" fill="${TEAL}"/><rect x="36" y="36" width="14" height="14" rx="4" fill="none" stroke="${TEAL}" stroke-width="4"/>`,
  'care-handoff': `<rect x="10" y="15" width="44" height="34" rx="9" fill="${TEAL}"/><path d="M19 32h25M35 22.500 44.500 32 35 41.500" ${line}/>`,
  'claim-review-workbench': `<rect x="15" y="9" width="34" height="46" rx="8" fill="${TEAL}"/><path d="M24 20h16" ${line}/><path d="m23 37 6.500 6.500L41 31" ${line}/>`,
  'agent-supervision-console': `<path d="M32 22v10M17 44v-6a6 6 0 0 1 6-6h18a6 6 0 0 1 6 6v6" fill="none" stroke="${TEAL}" stroke-width="5"/><circle cx="32" cy="18" r="9" fill="${TEAL}"/><circle cx="17" cy="46" r="8" fill="${TEAL}"/><circle cx="47" cy="46" r="8" fill="${TEAL}"/>`,
  'visit-prep': `<rect x="10" y="13" width="44" height="38" rx="9" fill="${TEAL}"/><path d="M17 33h7l5-10 7 18 4-8h7" ${line.replace('"6"', '"5.500"')}/>`,
  'vitals-data-viz': `<rect x="10" y="13" width="44" height="38" rx="9" fill="${TEAL}"/><path d="M18 38l7-10M39 34l7-10" ${line}/><circle cx="32" cy="41" r="0.500" ${line}/>`,
} as const;

export type MarkName = keyof typeof MARKS;

export const markSvg = (name: MarkName) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><style>.t{fill:${NAVY}}@media (prefers-color-scheme:dark){.t{stroke:#2a3a46;stroke-width:2}}</style><rect class="t" x="1" y="1" width="62" height="62" rx="14"/>${MARKS[name]}</svg>`;
