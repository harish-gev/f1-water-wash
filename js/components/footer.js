/**
 * Footer Component — Strict Red, White & Black Theme
 */
import { brandMarkSvg, icons } from '../icons.js';
import { BRAND_CONFIG } from '../data.js';

export function renderFooter() {
  return `
    <div class="curb-bar" aria-hidden="true"></div>
    <footer class="site-footer" role="contentinfo">
      <div class="container">
        <div class="footer-grid">
          <div>
            <a href="#home" class="brand-link" data-nav="home" style="margin-bottom: var(--space-4);">
              ${brandMarkSvg(36)}
              <span class="brand-wordmark">
                <span class="brand-name">F1 <span>WATER WASH</span></span>
                <span class="brand-sub">${BRAND_CONFIG.shortTag}</span>
              </span>
            </a>
            <p style="font-size: var(--text-sm); color: var(--color-white-dim); max-width: 34ch; margin-bottom: var(--space-4);">
              ${BRAND_CONFIG.tagline} Battery-powered doorstep washing across ${BRAND_CONFIG.serviceArea}.
            </p>
            <div style="display:flex; flex-wrap:wrap; gap:0.5rem;">
              <span class="badge badge-outline-light">${icons.droplet(12)} Customer Water</span>
              <span class="badge badge-red">${icons.battery(12)} Battery Powered</span>
            </div>
          </div>

          <div>
            <h2 class="footer-heading">Explore</h2>
            <ul class="footer-links">
              <li><a href="#home" data-nav="home">Home</a></li>
              <li><a href="#services" data-nav="services">Services & Add-ons</a></li>
              <li><a href="#gallery" data-nav="gallery">Before & After Gallery</a></li>
              <li><a href="#faq" data-nav="faq">Frequently Asked Questions</a></li>
              <li><a href="#about" data-nav="about">About & Contact</a></li>
            </ul>
          </div>

          <div>
            <h2 class="footer-heading">Booking & Policies</h2>
            <ul class="footer-links">
              <li><a href="#booking" data-nav="booking">Book a Wash (Guest)</a></li>
              <li><a href="#track" data-nav="track">Track Booking</a></li>
              <li><button type="button" data-policy="privacy">Privacy Policy</button></li>
              <li><button type="button" data-policy="terms">Terms & Conditions</button></li>
              <li><button type="button" data-policy="cancellation">Cancellation Policy</button></li>
              <li><button type="button" data-policy="refund">Refund Policy</button></li>
            </ul>
          </div>

          <div>
            <h2 class="footer-heading">Service Info</h2>
            <ul class="footer-links" style="color: var(--color-white-muted);">
              <li style="display:flex; gap:0.5rem; align-items:flex-start;">
                <span style="color:var(--color-red-bright); flex-shrink:0;">${icons.mapPin(16)}</span>
                <span>${BRAND_CONFIG.serviceArea}</span>
              </li>
              <li style="display:flex; gap:0.5rem; align-items:flex-start;">
                <span style="color:var(--color-red-bright); flex-shrink:0;">${icons.clock(16)}</span>
                <span>${BRAND_CONFIG.workingHours} · ~1 hr per booking</span>
              </li>
              <li style="display:flex; gap:0.5rem; align-items:flex-start;">
                <span style="color:var(--color-red-bright); flex-shrink:0;">${icons.phone(16)}</span>
                <span>${BRAND_CONFIG.phonePlaceholder}</span>
              </li>
              <li style="display:flex; gap:0.5rem; align-items:flex-start;">
                <span style="color:var(--color-red-bright); flex-shrink:0;">${icons.message(16)}</span>
                <span>${BRAND_CONFIG.whatsappPlaceholder}</span>
              </li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <span>© 2026 ${BRAND_CONFIG.name}. Original placeholder brand mark — zero third-party logos or trademarks.</span>
          <span>Frontend Prototype · Docs v${BRAND_CONFIG.docVersion}</span>
        </div>
      </div>
    </footer>
  `;
}
