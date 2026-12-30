/**
 * F1 Water Wash — Original Minimal Stroke Icons & Placeholder Brand Mark
 * CRITICAL: 100% original geometric brand mark — zero third-party logos or trademarks.
 */

export const brandMarkSvg = (size = 34) => `
  <svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <path d="M8 5H37L31 35H2L8 5Z" fill="#d9141c"/>
    <path d="M12.5 14L27.5 14L26.2 18.2H16.6L15.7 21.2H23.8L22.5 25.2H14.5L13.1 29.8H8.6L12.5 14Z" fill="#ffffff"/>
    <path d="M29.4 13.5C30.8 15.8 31.6 17.5 31.6 19.1C31.6 20.8 30.2 22.1 28.5 22.1C26.8 22.1 25.4 20.8 25.4 19.1C25.4 17.5 26.2 15.8 27.6 13.5C28 12.8 29 12.8 29.4 13.5Z" fill="#0c0c0d"/>
  </svg>
`;

const icon = (paths, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const icons = {
  droplet: (s = 20) => icon('<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>', s),
  battery: (s = 20) => icon('<rect x="2" y="7" width="16" height="10" rx="2"/><line x1="22" y1="11" x2="22" y2="13"/><path d="M10 9.5l-2 2.5h4l-2 2.5"/>', s),
  clock: (s = 20) => icon('<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>', s),
  shield: (s = 20) => icon('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>', s),
  car: (s = 20) => icon('<path d="M5 17h14v-5l-2-5H7l-2 5v5z"/><path d="M3 17h18v2H3z"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/>', s),
  bike: (s = 20) => icon('<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5L10 9h4l2.5 3.5"/><path d="M10 9l2 7.5h6.5"/><path d="M13 6h3"/>', s),
  sparkles: (s = 20) => icon('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 3v4"/><path d="M17 5h4"/>', s),
  mapPin: (s = 20) => icon('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>', s),
  navigation: (s = 20) => icon('<polygon points="3 11 22 2 13 21 11 13 3 11"/>', s),
  calendar: (s = 20) => icon('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>', s),
  check: (s = 20) => icon('<polyline points="20 6 9 17 4 12"/>', s),
  checkCircle: (s = 20) => icon('<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/>', s),
  alertCircle: (s = 20) => icon('<circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>', s),
  arrowRight: (s = 20) => icon('<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>', s),
  arrowLeft: (s = 20) => icon('<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>', s),
  chevronDown: (s = 20) => icon('<polyline points="6 9 12 15 18 9"/>', s),
  search: (s = 20) => icon('<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>', s),
  phone: (s = 20) => icon('<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>', s),
  message: (s = 20) => icon('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>', s),
  menu: (s = 22) => icon('<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>', s),
  close: (s = 22) => icon('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', s),
  sliders: (s = 20) => icon('<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>', s),
  lock: (s = 18) => icon('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', s),
  wallet: (s = 20) => icon('<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>', s),
  download: (s = 18) => icon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>', s),
  user: (s = 18) => icon('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', s),
  wrench: (s = 20) => icon('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>', s),
  plus: (s = 18) => icon('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', s),
  fileText: (s = 18) => icon('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>', s),
  chevronsLeftRight: (s = 18) => icon('<polyline points="8 7 3 12 8 17"/><polyline points="16 7 21 12 16 17"/>', s),
};
