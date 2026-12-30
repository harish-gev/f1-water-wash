/**
 * Responsive Header & Accessible Mobile Drawer Component
 */
import { brandMarkSvg, icons } from '../icons.js';
import { BRAND_CONFIG } from '../data.js';

export const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'services', label: 'Services' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'faq', label: 'FAQ' },
  { id: 'about', label: 'About & Contact' },
];

export function renderHeader(activeView = 'home') {
  return `
    <a href="#main-content" class="skip-link">Skip to main content</a>
    <header class="site-header" role="banner">
      <div class="container header-inner">
        <a href="#home" class="brand-link" data-nav="home" aria-label="${BRAND_CONFIG.name} Home">
          ${brandMarkSvg(36)}
          <span class="brand-wordmark">
            <span class="brand-name">F1 <span>WATER WASH</span></span>
            <span class="brand-sub">${BRAND_CONFIG.shortTag}</span>
          </span>
        </a>

        <nav class="nav-desktop" aria-label="Primary navigation">
          ${NAV_ITEMS.map((item) => `
            <a
              href="#${item.id}"
              class="nav-link"
              data-nav="${item.id}"
              ${activeView === item.id ? 'aria-current="page"' : ''}
            >${item.label}</a>
          `).join('')}
        </nav>

        <div class="header-actions">
          <button type="button" class="btn btn-outline-light btn-sm" data-nav="track">
            ${icons.search(15)} Track Booking
          </button>
          <button type="button" class="btn btn-primary btn-sm btn-angled" data-nav="booking">
            Book Now ${icons.arrowRight(15)}
          </button>
        </div>

        <button
          type="button"
          class="mobile-menu-btn"
          id="open-mobile-menu"
          aria-label="Open navigation menu"
          aria-expanded="false"
          aria-controls="mobile-drawer"
        >
          ${icons.menu(22)}
        </button>
      </div>
      <div class="curb-bar curb-bar-thin" aria-hidden="true"></div>
    </header>

    <div class="mobile-drawer" id="mobile-drawer" role="dialog" aria-modal="true" aria-label="Mobile navigation" aria-hidden="true">
      <div class="mobile-drawer-panel">
        <div class="mobile-drawer-header">
          <span class="brand-link">
            ${brandMarkSvg(30)}
            <span class="brand-wordmark">
              <span class="brand-name" style="font-size:1.25rem;">F1 <span>WATER WASH</span></span>
              <span class="brand-sub">Velachery, Chennai</span>
            </span>
          </span>
          <button type="button" class="mobile-menu-btn" id="close-mobile-menu" aria-label="Close navigation menu">
            ${icons.close(20)}
          </button>
        </div>

        <nav class="mobile-nav-list" aria-label="Mobile menu links">
          ${NAV_ITEMS.map((item) => `
            <a
              href="#${item.id}"
              class="mobile-nav-link"
              data-nav="${item.id}"
              ${activeView === item.id ? 'aria-current="page"' : ''}
            >
              <span>${item.label}</span>
              ${icons.arrowRight(15)}
            </a>
          `).join('')}
        </nav>

        <div class="mobile-drawer-cta">
          <button type="button" class="btn btn-primary btn-lg" data-nav="booking">
            Book a Wash ${icons.arrowRight(16)}
          </button>
          <button type="button" class="btn btn-outline-light" data-nav="track">
            ${icons.search(16)} Track Booking
          </button>
        </div>
      </div>
    </div>
  `;
}
