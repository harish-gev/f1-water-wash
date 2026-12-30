/**
 * F1 Water Wash — Main Application Bootstrap
 * Handles modular view switching, section scrolling, accessible modals, FAQ accordion, and notifications.
 */
import { BRAND_CONFIG, POLICIES, formatPrice } from './data.js';
import { store } from './store.js';
import { icons } from './icons.js';
import { renderHeader } from './components/header.js';
import { renderFooter } from './components/footer.js';
import { renderGallerySection, bindGalleryEvents } from './components/gallery.js';
import { renderBookingSection, bindBookingEvents, preselectServiceForBooking } from './components/booking.js';
import { renderTrackerSection, bindTrackerEvents, prefillTracker } from './components/tracker.js';

let activeView = 'home'; // 'home' | 'booking' | 'track'
let serviceFilter = 'all';
let openFaqId = 'faq-water';
let activePolicyKey = null;

const appRoot = document.getElementById('app');

function showToast(message) {
  let stack = document.getElementById('toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'toast-stack';
    stack.className = 'toast-stack';
    stack.setAttribute('role', 'status');
    stack.setAttribute('aria-live', 'polite');
    document.body.appendChild(stack);
  }
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span style="color:var(--color-red-bright); flex-shrink:0;">${icons.checkCircle(18)}</span><span>${message}</span>`;
  stack.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 260ms ease';
    setTimeout(() => toast.remove(), 280);
  }, 3600);
}

function navigateTo(target) {
  closeMobileDrawer();
  if (['booking', 'track'].includes(target)) {
    activeView = target;
    window.location.hash = target;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  // Sections live on the main 'home' editorial canvas
  const wasOtherView = activeView !== 'home';
  activeView = 'home';
  if (target !== 'home') {
    window.location.hash = target;
  } else {
    window.location.hash = 'home';
  }
  if (wasOtherView) {
    renderApp();
  } else {
    updateNavCurrent(target);
  }

  if (target === 'home') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    requestAnimationFrame(() => {
      document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
}

function updateNavCurrent(target) {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    if (el.classList.contains('nav-link') || el.classList.contains('mobile-nav-link')) {
      if (el.dataset.nav === target) {
        el.setAttribute('aria-current', 'page');
      } else {
        el.removeAttribute('aria-current');
      }
    }
  });
}

function openMobileDrawer() {
  const drawer = document.getElementById('mobile-drawer');
  const btn = document.getElementById('open-mobile-menu');
  if (!drawer) return;
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  btn?.setAttribute('aria-expanded', 'true');
  document.getElementById('close-mobile-menu')?.focus();
}

function closeMobileDrawer() {
  const drawer = document.getElementById('mobile-drawer');
  const btn = document.getElementById('open-mobile-menu');
  if (!drawer) return;
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  btn?.setAttribute('aria-expanded', 'false');
}

function renderHomeView() {
  const services = store.getActiveServices(serviceFilter === 'all' ? null : serviceFilter);
  const faqs = store.getState().faqs;

  return `
    <!-- HERO -->
    <section id="home" class="hero" aria-label="F1 Water Wash Hero">
      <div class="hero-bg">
        <img
          src="./assets/images/car-wash.jpg"
          alt="Unbranded crimson sports car receiving a precision high-pressure water rinse on glossy wet black asphalt with red and white curb stripes"
        />
      </div>
      <div class="hero-overlay" aria-hidden="true"></div>
      <div class="hero-slash" aria-hidden="true"></div>

      <div class="container hero-content">
        <div class="hero-kicker">
          ${icons.mapPin(14)} ${BRAND_CONFIG.serviceArea}
        </div>
        <h1 class="heading-hero hero-title">
          Pit-Stop <span class="accent">Clean</span>.<br/>At Your Doorstep.
        </h1>
        <p class="hero-subtitle">
          High-contrast precision car &amp; bike water washing delivered directly to your home or apartment. Cordless battery-powered equipment — zero electricity needed.
        </p>
        <div class="hero-actions">
          <button type="button" class="btn btn-primary btn-lg btn-angled" data-nav="booking">
            Book a Wash Now ${icons.arrowRight(16)}
          </button>
          <button type="button" class="btn btn-outline-light btn-lg" data-nav="track">
            ${icons.search(16)} Track Booking
          </button>
          <button type="button" class="btn btn-light btn-lg" data-nav="services">
            View Services
          </button>
        </div>

        <div class="hero-metrics">
          <div>
            <div class="hero-metric-val">7AM–8PM</div>
            <div class="hero-metric-lbl">Daily Working Hours</div>
          </div>
          <div>
            <div class="hero-metric-val">~60 Min</div>
            <div class="hero-metric-lbl">Planned Per Wash Slot</div>
          </div>
          <div>
            <div class="hero-metric-val">0 Plugs</div>
            <div class="hero-metric-lbl">Battery-Powered Gear</div>
          </div>
          <div>
            <div class="hero-metric-val">Guest OK</div>
            <div class="hero-metric-lbl">No Account Required</div>
          </div>
        </div>
      </div>
    </section>

    <!-- CUSTOMER REQUIREMENTS STRIP (Prominently displayed per Docs v1.4 Section 3) -->
    <section class="req-strip" aria-label="Before the wash requirements">
      <div class="container req-grid">
        <div class="req-box">
          <span class="req-icon">${icons.droplet(22)}</span>
          <div>
            <h2 class="req-title">Water Connection Required</h2>
            <p class="req-desc">Customers must provide access to a suitable water tap/connection at the washing location.</p>
          </div>
        </div>
        <div class="req-box req-box-dark">
          <span class="req-icon">${icons.battery(22)}</span>
          <div>
            <h2 class="req-title">Electricity Not Required</h2>
            <p class="req-desc">Our washing equipment operates fully on cordless battery power — zero wall socket needed.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- SERVICES CATALOG -->
    <section id="services" class="section section-light" aria-labelledby="services-heading">
      <div class="container">
        <div class="section-header section-header-split">
          <div>
            <span class="eyebrow">Services &amp; Optional Add-ons</span>
            <h2 id="services-heading" class="heading-display">Engineered for <span class="text-red-on-light">Cars &amp; Bikes</span></h2>
            <p class="lead" style="margin-top:var(--space-3);">
              Prices are set transparently and locked into each booking snapshot at the time you submit your request.
            </p>
          </div>
          <div class="filter-tabs" role="tablist" aria-label="Filter services by vehicle">
            <button type="button" class="filter-tab ${serviceFilter === 'all' ? 'active' : ''}" data-srv-filter="all">All</button>
            <button type="button" class="filter-tab ${serviceFilter === 'car' ? 'active' : ''}" data-srv-filter="car">Car</button>
            <button type="button" class="filter-tab ${serviceFilter === 'bike' ? 'active' : ''}" data-srv-filter="bike">Bike</button>
          </div>
        </div>

        <div class="services-grid">
          ${services.map((s) => `
            <article class="service-card">
              <div class="service-media">
                <img src="${s.image}" alt="${s.name} — unbranded vehicle care preview" loading="lazy" />
                <div class="service-badges">
                  <span class="badge ${s.type === 'base' ? 'badge-red' : 'badge-white'}">
                    ${s.type === 'base' ? 'Base Wash' : 'Add-on'}
                  </span>
                  <span class="badge badge-dark">
                    ${s.category === 'both' ? 'Car / Bike' : s.category}
                  </span>
                </div>
              </div>
              <div class="service-body">
                <h3 class="service-title">${s.name}</h3>
                <p class="service-desc">${s.description}</p>
                <ul class="service-highlights">
                  ${(s.highlights || []).map((h) => `<li>${icons.check(14)}<span>${h}</span></li>`).join('')}
                </ul>
                <div class="service-footer">
                  <div>
                    <div class="service-price-label">Price (Admin Set)</div>
                    <div class="service-price-val">${formatPrice(s.price)}</div>
                  </div>
                  <button type="button" class="btn btn-dark btn-sm" data-book-service="${s.id}">
                    Select ${icons.arrowRight(14)}
                  </button>
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      </div>
    </section>

    <!-- HOW IT WORKS -->
    <section class="section section-dark" aria-labelledby="how-heading">
      <div class="container">
        <div class="section-header">
          <span class="eyebrow">Booking Journey</span>
          <h2 id="how-heading" class="heading-display">How <span class="text-red-on-dark">It Works</span></h2>
          <p class="lead">Simple guest workflow — zero account creation, manual admin verification, and transparent tracking.</p>
        </div>

        <div class="steps-grid">
          <div class="step-card">
            <span class="step-num">01</span>
            <h3 class="step-title">Pick Vehicle &amp; Wash</h3>
            <p class="step-text">Select car or bike, choose a normal water wash, and optionally stack foam, interior, or chain lubrication add-ons.</p>
          </div>
          <div class="step-card">
            <span class="step-num">02</span>
            <h3 class="step-title">Pin Your Location</h3>
            <p class="step-text">Enter house/apartment details, water tap notes, and confirm your map pin inside Velachery &amp; nearby areas.</p>
          </div>
          <div class="step-card">
            <span class="step-num">03</span>
            <h3 class="step-title">Admin Review &amp; Call</h3>
            <p class="step-text">Requests start as Pending Approval. Our admin checks slot capacity and contacts you manually to confirm.</p>
          </div>
          <div class="step-card">
            <span class="step-num">04</span>
            <h3 class="step-title">Doorstep Wash &amp; Pay</h3>
            <p class="step-text">We arrive with battery-powered gear, complete your ~1-hour wash, and record UPI or cash payment manually.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- BEFORE & AFTER GALLERY -->
    <section id="gallery" class="section section-void" aria-label="Before and after gallery">
      ${renderGallerySection()}
    </section>

    <!-- WHY CHOOSE US -->
    <section class="section section-soft" aria-labelledby="why-heading">
      <div class="container">
        <div class="section-header">
          <span class="eyebrow">Why Choose F1 Water Wash</span>
          <h2 id="why-heading" class="heading-display">Built for <span class="text-red-on-light">Speed, Safety &amp; Trust</span></h2>
        </div>

        <div class="features-grid">
          <div class="feature-card">
            <span class="feature-icon">${icons.battery(22)}</span>
            <h3 style="font-family:var(--font-display); font-size:1.4rem; text-transform:uppercase;">Cordless Battery Gear</h3>
            <p style="font-size:var(--text-sm); color:var(--color-ink-body);">No extension cords across driveways or apartment lobbies. Just connect to your water source and we handle the rest.</p>
          </div>
          <div class="feature-card">
            <span class="feature-icon">${icons.shield(22)}</span>
            <h3 style="font-family:var(--font-display); font-size:1.4rem; text-transform:uppercase;">Human-Verified Slots</h3>
            <p style="font-size:var(--text-sm); color:var(--color-ink-body);">Every booking is checked against real capacity before confirmation so you never get double-booked or rushed.</p>
          </div>
          <div class="feature-card">
            <span class="feature-icon">${icons.lock(22)}</span>
            <h3 style="font-family:var(--font-display); font-size:1.4rem; text-transform:uppercase;">Locked Price Snapshots</h3>
            <p style="font-size:var(--text-sm); color:var(--color-ink-body);">Each booking records service names and prices at submission time — later rate edits never alter historical bookings.</p>
          </div>
          <div class="feature-card">
            <span class="feature-icon">${icons.user(22)}</span>
            <h3 style="font-family:var(--font-display); font-size:1.4rem; text-transform:uppercase;">Zero Account Friction</h3>
            <p style="font-size:var(--text-sm); color:var(--color-ink-body);">Book as a guest in seconds and securely track or request rescheduling using your Reference + Mobile Number.</p>
          </div>
          <div class="feature-card">
            <span class="feature-icon">${icons.sparkles(22)}</span>
            <h3 style="font-family:var(--font-display); font-size:1.4rem; text-transform:uppercase;">Paint-Safe Finish</h3>
            <p style="font-size:var(--text-sm); color:var(--color-ink-body);">Controlled pressure, microfiber cloths, and optional pH-neutral snow foam protect gloss paint and delicate fairings.</p>
          </div>
          <div class="feature-card">
            <span class="feature-icon">${icons.wallet(22)}</span>
            <h3 style="font-family:var(--font-display); font-size:1.4rem; text-transform:uppercase;">Simple UPI &amp; Cash</h3>
            <p style="font-size:var(--text-sm); color:var(--color-ink-body);">No surprise online prepayments or forced subscriptions in v1.4. Pay via UPI or cash, tracked transparently.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- SERVICE AREA -->
    <section class="section section-dark" aria-labelledby="area-heading">
      <div class="container area-grid">
        <div>
          <span class="eyebrow">Coverage Zone</span>
          <h2 id="area-heading" class="heading-display">Serving <span class="text-red-on-dark">Velachery &amp; Nearby</span>, Chennai</h2>
          <p class="lead" style="margin-top:var(--space-3);">
            Initial launch focuses tightly on Velachery and surrounding neighbourhoods for reliable 1-hour doorstep turnaround. Exact boundary confirmation happens during admin contact.
          </p>
          <div class="area-chips">
            ${BRAND_CONFIG.nearbyAreas.map((area, i) => `
              <span class="area-chip ${i === 0 ? 'area-chip-primary' : ''}">${icons.mapPin(12)} ${area}</span>
            `).join('')}
          </div>
        </div>
        <div class="card-dark" style="padding:var(--space-6); border-top:3px solid var(--color-red-primary);">
          <div class="map-box" style="cursor:default; height:280px;">
            <div class="map-road-h"></div>
            <div class="map-road-v"></div>
            <div class="map-zone-ring" style="width:220px; height:220px;"></div>
            <div class="map-pin" style="left:50%; top:52%;">${icons.droplet(14)}</div>
            <div class="map-overlay-label">PRIMARY HUB · VELACHERY, CHENNAI · 12.9815°N, 80.2180°E</div>
          </div>
          <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:var(--space-3); margin-top:var(--space-4); font-size:var(--text-xs); color:var(--color-white-dim);">
            <span>Working Hours: <strong style="color:#fff;">${BRAND_CONFIG.workingHours}</strong></span>
            <span>Exact boundary: <strong style="color:var(--color-red-bright);">Pending final sign-off</strong></span>
          </div>
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section id="faq" class="section section-light" aria-labelledby="faq-heading">
      <div class="container container-narrow">
        <div class="section-header">
          <span class="eyebrow">Frequently Asked Questions</span>
          <h2 id="faq-heading" class="heading-display">Straight <span class="text-red-on-light">Answers</span></h2>
        </div>

        <div class="accordion">
          ${faqs.map((faq) => {
            const isOpen = openFaqId === faq.id;
            return `
              <div class="accordion-item ${isOpen ? 'open' : ''}">
                <button
                  type="button"
                  class="accordion-trigger"
                  data-faq-id="${faq.id}"
                  aria-expanded="${isOpen}"
                >
                  <span>
                    ${faq.highlight ? '<span class="badge badge-red-soft" style="margin-right:0.5rem;">Key Rule</span>' : ''}
                    ${faq.question}
                  </span>
                  <span class="accordion-icon" aria-hidden="true">${icons.chevronDown(16)}</span>
                </button>
                <div class="accordion-panel">
                  <div class="accordion-inner">
                    <p class="accordion-body">${faq.answer}</p>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </section>

    <!-- ABOUT & CONTACT -->
    <section id="about" class="section section-dark" aria-labelledby="about-heading">
      <div class="container">
        <div class="section-header section-header-split">
          <div>
            <span class="eyebrow">About &amp; Contact</span>
            <h2 id="about-heading" class="heading-display">Built for <span class="text-red-on-dark">Velachery Drivers &amp; Riders</span></h2>
            <p class="lead" style="margin-top:var(--space-3);">
              F1 Water Wash combines motorsport-inspired cleanliness and presentation with a lean, honest doorstep service workflow. All third-party brand logos and trademarks have been intentionally excluded from our design system and photography.
            </p>
          </div>
          <button type="button" class="btn btn-primary btn-lg btn-angled" data-nav="booking">
            Book Your Slot ${icons.arrowRight(16)}
          </button>
        </div>

        <div class="contact-grid">
          <div class="card-dark" style="padding:var(--space-6); border-left:4px solid var(--color-red-primary);">
            <div style="color:var(--color-red-bright); margin-bottom:var(--space-3);">${icons.phone(24)}</div>
            <h3 style="font-family:var(--font-display); font-size:1.4rem; text-transform:uppercase; margin-bottom:var(--space-2);">Phone Support</h3>
            <p style="font-size:var(--text-sm); color:var(--color-white-muted);">${BRAND_CONFIG.phonePlaceholder}</p>
            <p style="font-size:var(--text-xs); color:var(--color-white-dim); margin-top:var(--space-2);">Swap final number inside <code>js/data.js</code>.</p>
          </div>

          <div class="card-dark" style="padding:var(--space-6); border-left:4px solid var(--color-red-primary);">
            <div style="color:var(--color-red-bright); margin-bottom:var(--space-3);">${icons.message(24)}</div>
            <h3 style="font-family:var(--font-display); font-size:1.4rem; text-transform:uppercase; margin-bottom:var(--space-2);">WhatsApp Contact</h3>
            <p style="font-size:var(--text-sm); color:var(--color-white-muted);">${BRAND_CONFIG.whatsappPlaceholder}</p>
            <p style="font-size:var(--text-xs); color:var(--color-white-dim); margin-top:var(--space-2);">Manual chat link used in v1.4 (no paid API required).</p>
          </div>

          <div class="card-dark" style="padding:var(--space-6); border-left:4px solid var(--color-red-primary);">
            <div style="color:var(--color-red-bright); margin-bottom:var(--space-3);">${icons.clock(24)}</div>
            <h3 style="font-family:var(--font-display); font-size:1.4rem; text-transform:uppercase; margin-bottom:var(--space-2);">Hours &amp; Zone</h3>
            <p style="font-size:var(--text-sm); color:var(--color-white-muted);">${BRAND_CONFIG.workingHours} · 7 days (planned)</p>
            <p style="font-size:var(--text-xs); color:var(--color-white-dim); margin-top:var(--space-2);">${BRAND_CONFIG.serviceArea}</p>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderPolicyModal() {
  if (!activePolicyKey || !POLICIES[activePolicyKey]) return '';
  const policy = POLICIES[activePolicyKey];
  return `
    <div class="modal-backdrop" id="policy-modal" role="dialog" aria-modal="true" aria-labelledby="policy-modal-title">
      <div class="modal-card">
        <div class="modal-header">
          <div>
            <span class="badge badge-red-soft" style="margin-bottom:0.4rem;">Draft Policy · ${policy.updated}</span>
            <h2 id="policy-modal-title" class="heading-display" style="font-size:1.9rem;">${policy.title}</h2>
          </div>
          <button type="button" class="modal-close" id="close-policy-modal" aria-label="Close policy dialog">${icons.close(18)}</button>
        </div>
        <div class="modal-body">
          ${policy.sections.map((sec) => `
            <div>
              <h3 style="font-family:var(--font-display); font-size:1.25rem; text-transform:uppercase; margin-bottom:0.25rem;">${sec.h}</h3>
              <p style="font-size:var(--text-sm); color:var(--color-ink-body);">${sec.p}</p>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderApp() {
  const mainHtml =
    activeView === 'booking'
      ? `<section class="section section-soft" style="min-height:76vh;">${renderBookingSection()}</section>`
      : activeView === 'track'
      ? `<section class="section section-dark" style="min-height:76vh;">${renderTrackerSection()}</section>`
      : renderHomeView();

  appRoot.innerHTML = `
    ${renderHeader(activeView)}
    <main id="main-content" tabindex="-1">
      ${mainHtml}
    </main>
    ${renderFooter()}
    ${renderPolicyModal()}
  `;

  bindGlobalEvents();
  if (activeView === 'home') {
    bindGalleryEvents(renderApp);
  } else if (activeView === 'booking') {
    bindBookingEvents(renderApp, showToast, async (ref, mobile) => {
      await prefillTracker(ref, mobile);
      navigateTo('track');
    });
  } else if (activeView === 'track') {
    bindTrackerEvents(renderApp, showToast);
  }
}

function bindGlobalEvents() {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(el.dataset.nav);
    });
  });

  document.getElementById('open-mobile-menu')?.addEventListener('click', openMobileDrawer);
  document.getElementById('close-mobile-menu')?.addEventListener('click', closeMobileDrawer);
  document.getElementById('mobile-drawer')?.addEventListener('click', (e) => {
    if (e.target.id === 'mobile-drawer') closeMobileDrawer();
  });

  document.querySelectorAll('[data-srv-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      serviceFilter = btn.dataset.srvFilter;
      renderApp();
    });
  });

  document.querySelectorAll('[data-book-service]').forEach((btn) => {
    btn.addEventListener('click', () => {
      preselectServiceForBooking(btn.dataset.bookService);
      navigateTo('booking');
    });
  });

  document.querySelectorAll('[data-faq-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.faqId;
      openFaqId = openFaqId === id ? null : id;
      renderApp();
    });
  });

  document.querySelectorAll('[data-policy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activePolicyKey = btn.dataset.policy;
      renderApp();
      document.getElementById('close-policy-modal')?.focus();
    });
  });

  document.getElementById('close-policy-modal')?.addEventListener('click', () => {
    activePolicyKey = null;
    renderApp();
  });
  document.getElementById('policy-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'policy-modal') {
      activePolicyKey = null;
      renderApp();
    }
  });
}

// Keyboard Escape closes drawer or modal
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (activePolicyKey) {
      activePolicyKey = null;
      renderApp();
    } else {
      closeMobileDrawer();
    }
  }
});

// Initial hash routing + live backend hydration
const initHash = window.location.hash.replace('#', '');
if (['booking', 'track'].includes(initHash)) {
  activeView = initHash;
}
renderApp();
store.hydratePublic().then(() => renderApp());
if (['services', 'gallery', 'faq', 'about'].includes(initHash)) {
  requestAnimationFrame(() => {
    document.getElementById(initHash)?.scrollIntoView({ behavior: 'auto' });
  });
}
