/**
 * Multi-Step Guest Booking Wizard Component
 * Mirrors Project Documentation v1.4 Section 5 exactly:
 * Vehicle -> Services & Add-ons -> Customer & Location Pin -> Date & Slot Grid -> Payment & Review -> Pending Approval
 */
import { BRAND_CONFIG, TIME_SLOTS, formatPrice, formatDateReadable, getOffsetDateISO } from '../data.js';
import { store } from '../store.js';
import { icons } from '../icons.js';

const STEPS = [
  { num: 1, label: 'Vehicle' },
  { num: 2, label: 'Services' },
  { num: 3, label: 'Location' },
  { num: 4, label: 'Date & Slot' },
  { num: 5, label: 'Confirm' },
];

let draft = createEmptyDraft();
let submittedBooking = null;

function createEmptyDraft() {
  return {
    step: 1,
    vehicleType: 'car',
    selectedBaseId: 'srv-car-base',
    selectedAddonIds: [],
    customerName: '',
    mobile: '',
    vehicleModel: '',
    registration: '',
    address: '',
    landmark: '',
    instructions: '',
    coords: { lat: BRAND_CONFIG.defaultCoords.lat, lng: BRAND_CONFIG.defaultCoords.lng, pinX: 50, pinY: 50 },
    date: getOffsetDateISO(1),
    timeSlot: '',
    paymentMethod: 'UPI',
    waterAcknowledged: false,
  };
}

export function preselectServiceForBooking(serviceId) {
  const srv = store.getState().services.find((s) => s.id === serviceId);
  if (!srv) return;
  submittedBooking = null;
  if (srv.category === 'car' || srv.category === 'bike') {
    draft.vehicleType = srv.category;
  }
  if (srv.type === 'base') {
    draft.selectedBaseId = srv.id;
  } else if (!draft.selectedAddonIds.includes(srv.id)) {
    draft.selectedAddonIds.push(srv.id);
  }
  draft.step = 2;
}

export function resetBookingWizard() {
  draft = createEmptyDraft();
  submittedBooking = null;
}

function getSelectedServices() {
  const all = store.getState().services;
  const ids = [draft.selectedBaseId, ...draft.selectedAddonIds].filter(Boolean);
  return ids.map((id) => all.find((s) => s.id === id && s.active)).filter(Boolean);
}

function computeSummaryTotal(selected) {
  if (!selected.length) return '—';
  if (selected.some((s) => s.price === null || s.price === undefined)) {
    return 'Set by admin';
  }
  const total = selected.reduce((sum, s) => sum + Number(s.price), 0);
  return formatPrice(total);
}

export function renderBookingSection() {
  if (submittedBooking) {
    return renderConfirmation(submittedBooking);
  }

  const availableServices = store.getActiveServices(draft.vehicleType);
  const baseServices = availableServices.filter((s) => s.type === 'base');
  const addonServices = availableServices.filter((s) => s.type === 'addon');
  if (!baseServices.some((b) => b.id === draft.selectedBaseId) && baseServices.length) {
    draft.selectedBaseId = baseServices[0].id;
  }

  const selected = getSelectedServices();

  return `
    <div class="container">
      <div class="section-header">
        <span class="eyebrow">Guest Booking — No Account Required</span>
        <h2 class="heading-display">Book Your <span class="text-red-on-light">Doorstep Wash</span></h2>
        <p class="lead">Submit your appointment request in under two minutes. Our admin reviews your slot and contacts you manually to confirm.</p>
      </div>

      <div class="notice-box" style="margin-bottom: var(--space-6);">
        <span style="color:var(--color-red-primary); flex-shrink:0;">${icons.droplet(20)}</span>
        <div>
          <strong>Before You Book:</strong> Customer provides a suitable <strong>water connection</strong> at the wash location.
          <strong>Electricity is NOT required</strong> — our equipment is fully battery-powered.
        </div>
      </div>

      <div class="stepper" role="tablist" aria-label="Booking steps">
        ${STEPS.map((st) => `
          <button
            type="button"
            class="stepper-btn ${draft.step === st.num ? 'active' : ''} ${draft.step > st.num ? 'done' : ''}"
            data-step-jump="${st.num}"
            role="tab"
            aria-selected="${draft.step === st.num}"
            ${st.num > draft.step ? 'disabled' : ''}
          >
            <span class="stepper-num">0${st.num}</span>
            <span class="stepper-label">${st.label}</span>
          </button>
        `).join('')}
      </div>

      <div class="booking-shell">
        <div class="booking-panel">
          ${renderCurrentStep(baseServices, addonServices, selected)}
        </div>

        <aside class="summary-card" aria-label="Booking summary">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="badge badge-red">Live Summary</span>
            <span style="font-size:var(--text-xs); color:var(--color-white-dim); text-transform:uppercase; font-weight:700;">
              ${draft.vehicleType === 'car' ? 'Car' : 'Bike'} · 1 Vehicle
            </span>
          </div>

          <div>
            ${selected.length ? selected.map((s) => `
              <div class="summary-row">
                <span>${s.name}</span>
                <span style="font-weight:700; white-space:nowrap;">${formatPrice(s.price)}</span>
              </div>
            `).join('') : '<p style="font-size:var(--text-sm); color:var(--color-white-dim);">Select a base wash to begin.</p>'}
          </div>

          <div class="summary-row">
            <span style="color:var(--color-white-dim);">Date &amp; Slot</span>
            <span style="text-align:right; font-weight:600;">
              ${draft.date ? formatDateReadable(draft.date) : '—'}<br/>
              <span style="color:var(--color-red-bright);">${draft.timeSlot || 'Not picked'}</span>
            </span>
          </div>

          <div class="summary-row">
            <span style="color:var(--color-white-dim);">Payment</span>
            <span style="font-weight:700;">${draft.paymentMethod} (Manual)</span>
          </div>

          <div class="summary-total">
            <span style="font-size:var(--text-xs); font-weight:800; text-transform:uppercase; letter-spacing:0.1em;">Estimated Total</span>
            <span class="summary-total-val">${computeSummaryTotal(selected)}</span>
          </div>

          <p style="font-size:var(--text-xs); color:var(--color-white-dim); line-height:1.5;">
            Prices are controlled by the admin. Each booking saves a locked snapshot of selected service names &amp; prices upon submission. Status starts as <strong>Pending Approval</strong>.
          </p>
        </aside>
      </div>
    </div>
  `;
}

function renderCurrentStep(baseServices, addonServices, selected) {
  if (draft.step === 1) {
    return `
      <h3 style="font-family:var(--font-display); font-size:1.75rem; text-transform:uppercase; margin-bottom:var(--space-2);">01. Choose Your Vehicle Type</h3>
      <p style="font-size:var(--text-sm); color:var(--color-ink-muted); margin-bottom:var(--space-5);">One vehicle per booking is recommended for the initial release.</p>
      <div class="choice-grid choice-grid-2">
        <button type="button" class="choice-card ${draft.vehicleType === 'car' ? 'selected' : ''}" data-vehicle="car">
          <div class="choice-card-row">
            <span style="color:var(--color-red-primary);">${icons.car(30)}</span>
            <span class="choice-check">${draft.vehicleType === 'car' ? icons.check(13) : ''}</span>
          </div>
          <span class="choice-title">Car</span>
          <span style="font-size:var(--text-sm); color:var(--color-ink-body);">Hatchback, sedan, SUV, or coupe exterior &amp; optional interior care.</span>
        </button>

        <button type="button" class="choice-card ${draft.vehicleType === 'bike' ? 'selected' : ''}" data-vehicle="bike">
          <div class="choice-card-row">
            <span style="color:var(--color-red-primary);">${icons.bike(30)}</span>
            <span class="choice-check">${draft.vehicleType === 'bike' ? icons.check(13) : ''}</span>
          </div>
          <span class="choice-title">Bike</span>
          <span style="font-size:var(--text-sm); color:var(--color-ink-body);">Scooter, commuter, or sport motorcycle wash &amp; chain lubrication.</span>
        </button>
      </div>
      <div class="wizard-nav">
        <span style="font-size:var(--text-xs); color:var(--color-ink-muted);">Approx. 1 hour per wash booking</span>
        <button type="button" class="btn btn-primary" data-step-next>Next: Select Services ${icons.arrowRight(15)}</button>
      </div>
    `;
  }

  if (draft.step === 2) {
    return `
      <h3 style="font-family:var(--font-display); font-size:1.75rem; text-transform:uppercase; margin-bottom:var(--space-2);">02. Select Base Wash &amp; Optional Add-ons</h3>
      <p style="font-size:var(--text-sm); color:var(--color-ink-muted); margin-bottom:var(--space-5);">Showing active admin-configured services for your ${draft.vehicleType}.</p>

      <h4 style="font-size:var(--text-xs); text-transform:uppercase; letter-spacing:0.1em; color:var(--color-red-hover); margin-bottom:var(--space-3);">Base Wash (Required)</h4>
      <div class="choice-grid choice-grid-2" style="margin-bottom: var(--space-6);">
        ${baseServices.map((s) => `
          <button type="button" class="choice-card ${draft.selectedBaseId === s.id ? 'selected' : ''}" data-base-service="${s.id}">
            <div class="choice-card-row">
              <span class="choice-title" style="font-size:1.2rem;">${s.name}</span>
              <span class="choice-check">${draft.selectedBaseId === s.id ? icons.check(13) : ''}</span>
            </div>
            <span style="font-size:var(--text-xs); color:var(--color-ink-body);">${s.description}</span>
            <span class="badge badge-dark" style="margin-top:var(--space-2);">${formatPrice(s.price)}</span>
          </button>
        `).join('')}
      </div>

      <h4 style="font-size:var(--text-xs); text-transform:uppercase; letter-spacing:0.1em; color:var(--color-ink-muted); margin-bottom:var(--space-3);">Optional Add-ons</h4>
      <div class="choice-grid choice-grid-2">
        ${addonServices.map((s) => {
          const picked = draft.selectedAddonIds.includes(s.id);
          return `
            <button type="button" class="choice-card ${picked ? 'selected' : ''}" data-addon-service="${s.id}">
              <div class="choice-card-row">
                <span class="choice-title" style="font-size:1.12rem;">${s.name}</span>
                <span class="choice-check">${picked ? icons.check(13) : ''}</span>
              </div>
              <span style="font-size:var(--text-xs); color:var(--color-ink-body);">${s.description}</span>
              <span class="badge badge-outline-dark" style="margin-top:var(--space-2);">${formatPrice(s.price)}</span>
            </button>
          `;
        }).join('')}
      </div>

      <div class="wizard-nav">
        <button type="button" class="btn btn-outline-dark" data-step-prev>${icons.arrowLeft(15)} Back</button>
        <button type="button" class="btn btn-primary" data-step-next>Next: Details &amp; Location ${icons.arrowRight(15)}</button>
      </div>
    `;
  }

  if (draft.step === 3) {
    return `
      <h3 style="font-family:var(--font-display); font-size:1.75rem; text-transform:uppercase; margin-bottom:var(--space-2);">03. Customer Details &amp; Doorstep Pin</h3>
      <p style="font-size:var(--text-sm); color:var(--color-ink-muted); margin-bottom:var(--space-5);">No login needed. Provide your mobile number for booking lookup and admin confirmation.</p>

      <div class="form-grid form-grid-2" style="margin-bottom: var(--space-5);">
        <div class="field">
          <label class="field-label" for="bk-name">Full Name *</label>
          <input id="bk-name" class="input" type="text" value="${escapeAttr(draft.customerName)}" placeholder="e.g., Arjun Karthik" required />
        </div>
        <div class="field">
          <label class="field-label" for="bk-mobile">Mobile Number *</label>
          <input id="bk-mobile" class="input" type="tel" maxlength="10" value="${escapeAttr(draft.mobile)}" placeholder="10-digit mobile number" required />
        </div>
        <div class="field">
          <label class="field-label" for="bk-model">Vehicle Model *</label>
          <input id="bk-model" class="input" type="text" value="${escapeAttr(draft.vehicleModel)}" placeholder="${draft.vehicleType === 'car' ? 'e.g., Compact SUV / Sedan' : 'e.g., 150cc / 250cc Bike'}" required />
        </div>
        <div class="field">
          <label class="field-label" for="bk-reg">Registration No. (Optional)</label>
          <input id="bk-reg" class="input" type="text" value="${escapeAttr(draft.registration)}" placeholder="e.g., TN09AB1234" />
        </div>
      </div>

      <div class="field" style="margin-bottom: var(--space-4);">
        <label class="field-label" for="bk-address">House / Apartment &amp; Street Address *</label>
        <input id="bk-address" class="input" type="text" value="${escapeAttr(draft.address)}" placeholder="Door No, Apartment, Street, Area (Velachery & nearby)" required />
      </div>

      <div class="form-grid form-grid-2" style="margin-bottom: var(--space-4);">
        <div class="field">
          <label class="field-label" for="bk-landmark">Landmark</label>
          <input id="bk-landmark" class="input" type="text" value="${escapeAttr(draft.landmark)}" placeholder="Opposite park / temple / school" />
        </div>
        <div class="field">
          <label class="field-label" for="bk-instructions">Water Access &amp; Entry Instructions</label>
          <input id="bk-instructions" class="input" type="text" value="${escapeAttr(draft.instructions)}" placeholder="Floor, parking pillar, tap location" />
        </div>
      </div>

      <div style="margin-top:var(--space-5);">
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:var(--space-2); margin-bottom:var(--space-2);">
          <span class="field-label">Interactive Location Pin (Click map to adjust)</span>
          <button type="button" class="btn btn-outline-dark btn-sm" id="bk-gps-btn">${icons.navigation(14)} Use Current GPS</button>
        </div>
        <div class="map-box" id="bk-map-box" role="application" aria-label="Interactive service pin selector in Velachery area">
          <div class="map-road-h"></div>
          <div class="map-road-v"></div>
          <div class="map-zone-ring"></div>
          <div class="map-pin" id="bk-map-pin" style="left:${draft.coords.pinX}%; top:${draft.coords.pinY}%;">
            ${icons.droplet(14)}
          </div>
          <div class="map-overlay-label" id="bk-coords-label">
            VELACHERY ZONE · ${draft.coords.lat.toFixed(4)}, ${draft.coords.lng.toFixed(4)}
          </div>
        </div>
        <p class="field-hint" style="margin-top:var(--space-2);">
          Offline preview grid simulating the planned Leaflet / policy-compliant OpenStreetMap pin selector. Coordinates are saved for admin navigation.
        </p>
      </div>

      <div class="wizard-nav">
        <button type="button" class="btn btn-outline-dark" data-step-prev>${icons.arrowLeft(15)} Back</button>
        <button type="button" class="btn btn-primary" data-step-next>Next: Date &amp; Time Slot ${icons.arrowRight(15)}</button>
      </div>
    `;
  }

  if (draft.step === 4) {
    return `
      <h3 style="font-family:var(--font-display); font-size:1.75rem; text-transform:uppercase; margin-bottom:var(--space-2);">04. Pick Preferred Date &amp; Time Slot</h3>
      <p style="font-size:var(--text-sm); color:var(--color-ink-muted); margin-bottom:var(--space-5);">Working hours: ${BRAND_CONFIG.workingHours}. Initial wash duration is one hour per slot. Blocked or confirmed slots cannot be picked.</p>

      <div class="field" style="max-width: 280px; margin-bottom: var(--space-5);">
        <label class="field-label" for="bk-date">Preferred Date *</label>
        <input id="bk-date" class="input" type="date" min="${getOffsetDateISO(0)}" value="${draft.date}" />
      </div>

      <div class="slots-grid" role="radiogroup" aria-label="Available time slots">
        ${TIME_SLOTS.map((slot) => {
          const info = store.getSlotStatus(draft.date, slot);
          const disabled = info.status !== 'available';
          const isSelected = draft.timeSlot === slot && !disabled;
          const label = info.status === 'blocked' ? 'Blocked' : info.status === 'booked' ? 'Full' : info.pendingCount ? `${info.pendingCount} Pending` : 'Open';
          return `
            <button
              type="button"
              class="slot-btn ${isSelected ? 'selected' : ''}"
              data-slot="${slot}"
              ${disabled ? 'disabled' : ''}
              role="radio"
              aria-checked="${isSelected}"
            >
              <span>${slot}</span>
              <span class="slot-meta">${label}</span>
            </button>
          `;
        }).join('')}
      </div>

      <div class="wizard-nav">
        <button type="button" class="btn btn-outline-dark" data-step-prev>${icons.arrowLeft(15)} Back</button>
        <button type="button" class="btn btn-primary" data-step-next>Next: Review &amp; Submit ${icons.arrowRight(15)}</button>
      </div>
    `;
  }

  // Step 5: Payment & Review
  return `
    <h3 style="font-family:var(--font-display); font-size:1.75rem; text-transform:uppercase; margin-bottom:var(--space-2);">05. Payment Preference &amp; Final Review</h3>
    <p style="font-size:var(--text-sm); color:var(--color-ink-muted); margin-bottom:var(--space-5);">Payments are tracked manually — no online payment is charged now.</p>

    <div class="choice-grid choice-grid-2" style="margin-bottom: var(--space-5);">
      <button type="button" class="choice-card ${draft.paymentMethod === 'UPI' ? 'selected' : ''}" data-payment="UPI">
        <div class="choice-card-row">
          <span class="choice-title" style="font-size:1.25rem;">UPI Payment</span>
          <span class="choice-check">${draft.paymentMethod === 'UPI' ? icons.check(13) : ''}</span>
        </div>
        <span style="font-size:var(--text-xs); color:var(--color-ink-body);">Pay directly via UPI after confirmation/service; tracked manually by admin.</span>
      </button>
      <button type="button" class="choice-card ${draft.paymentMethod === 'Cash' ? 'selected' : ''}" data-payment="Cash">
        <div class="choice-card-row">
          <span class="choice-title" style="font-size:1.25rem;">Cash on Service</span>
          <span class="choice-check">${draft.paymentMethod === 'Cash' ? icons.check(13) : ''}</span>
        </div>
        <span style="font-size:var(--text-xs); color:var(--color-ink-body);">Hand over cash at doorstep upon wash completion.</span>
      </button>
    </div>

    <div style="background:var(--color-white-soft); border:1px solid var(--color-border-light); padding:var(--space-4); margin-bottom:var(--space-5); font-size:var(--text-sm); display:grid; gap:0.45rem;">
      <div><strong>Customer:</strong> ${escapeHtml(draft.customerName)} · ${escapeHtml(draft.mobile)}</div>
      <div><strong>Vehicle:</strong> ${draft.vehicleType.toUpperCase()} — ${escapeHtml(draft.vehicleModel)} ${draft.registration ? `(${escapeHtml(draft.registration)})` : ''}</div>
      <div><strong>Address:</strong> ${escapeHtml(draft.address)}${draft.landmark ? `, ${escapeHtml(draft.landmark)}` : ''}</div>
      <div><strong>Appointment Request:</strong> ${formatDateReadable(draft.date)} at ${draft.timeSlot}</div>
      <div><strong>Selected:</strong> ${selected.map((s) => s.name).join(', ')}</div>
    </div>

    <label style="display:flex; gap:0.65rem; align-items:flex-start; font-size:var(--text-sm); cursor:pointer;">
      <input type="checkbox" id="bk-water-ack" ${draft.waterAcknowledged ? 'checked' : ''} style="margin-top:4px; accent-color:#d9141c;" />
      <span>I confirm I can provide access to a suitable <strong>water connection</strong> at the wash location (no electricity needed — equipment is battery-powered) and understand my request stays <strong>Pending Approval</strong> until confirmed by the admin.</span>
    </label>

    <div class="wizard-nav">
      <button type="button" class="btn btn-outline-dark" data-step-prev>${icons.arrowLeft(15)} Back</button>
      <button type="button" class="btn btn-primary btn-lg btn-angled" id="bk-submit-btn">
        Submit Booking Request ${icons.arrowRight(16)}
      </button>
    </div>
  `;
}

function renderConfirmation(b) {
  return `
    <div class="container container-narrow">
      <div class="booking-panel" style="border-top: 5px solid var(--color-red-primary);">
        <div style="display:flex; align-items:center; gap:var(--space-3); margin-bottom:var(--space-4);">
          <span style="color:var(--color-red-primary);">${icons.checkCircle(34)}</span>
          <div>
            <span class="badge badge-red-soft">Status: Pending Approval</span>
            <h2 class="heading-display" style="margin-top:4px;">Request Received</h2>
          </div>
        </div>

        <p style="font-size:var(--text-base); color:var(--color-ink-body); margin-bottom:var(--space-6);">
          Your request is saved with a locked service snapshot. Please note this is <strong>not yet a confirmed appointment</strong> — our admin will verify slot availability and contact you manually via phone or WhatsApp.
        </p>

        <div style="background:var(--color-black-asphalt); color:var(--color-white-pure); padding:var(--space-5); display:flex; flex-wrap:wrap; justify-content:space-between; gap:var(--space-4); margin-bottom:var(--space-6);">
          <div>
            <div style="font-size:var(--text-xs); text-transform:uppercase; letter-spacing:0.12em; color:var(--color-white-dim);">Booking Reference</div>
            <div class="mono" style="font-size:1.65rem; font-weight:800; color:var(--color-red-bright);">${b.ref}</div>
          </div>
          <div>
            <div style="font-size:var(--text-xs); text-transform:uppercase; letter-spacing:0.12em; color:var(--color-white-dim);">Lookup Mobile</div>
            <div class="mono" style="font-size:1.3rem; font-weight:700;">${b.mobile}</div>
          </div>
        </div>

        <div class="form-grid form-grid-2" style="font-size:var(--text-sm); margin-bottom:var(--space-6);">
          <div><strong>Vehicle:</strong> ${b.vehicleType.toUpperCase()} · ${escapeHtml(b.vehicleModel)}</div>
          <div><strong>Requested Slot:</strong> ${formatDateReadable(b.date)} · ${b.timeSlot}</div>
          <div><strong>Services Snapshot:</strong> ${b.servicesSnapshot.map((s) => `${s.name} (${formatPrice(s.price)})`).join(', ')}</div>
          <div><strong>Total Snapshot:</strong> ${formatPrice(b.totalSnapshot)}</div>
          <div><strong>Address:</strong> ${escapeHtml(b.address)}</div>
          <div><strong>Payment Method:</strong> ${b.paymentMethod} (Manual)</div>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:var(--space-3);">
          <button type="button" class="btn btn-primary" data-track-prefill="${b.ref}|${b.mobile}">
            ${icons.search(15)} Track This Booking
          </button>
          <button type="button" class="btn btn-outline-dark" id="bk-new-btn">Book Another Wash</button>
        </div>
      </div>
    </div>
  `;
}

export function bindBookingEvents(rerender, notify, onTrackPrefill) {
  const saveInputs = () => {
    const get = (id) => document.getElementById(id)?.value;
    if (get('bk-name') !== undefined) draft.customerName = get('bk-name');
    if (get('bk-mobile') !== undefined) draft.mobile = get('bk-mobile');
    if (get('bk-model') !== undefined) draft.vehicleModel = get('bk-model');
    if (get('bk-reg') !== undefined) draft.registration = get('bk-reg');
    if (get('bk-address') !== undefined) draft.address = get('bk-address');
    if (get('bk-landmark') !== undefined) draft.landmark = get('bk-landmark');
    if (get('bk-instructions') !== undefined) draft.instructions = get('bk-instructions');
    const ack = document.getElementById('bk-water-ack');
    if (ack) draft.waterAcknowledged = ack.checked;
  };

  document.querySelectorAll('[data-vehicle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.vehicleType = btn.dataset.vehicle;
      draft.selectedAddonIds = [];
      const bases = store.getActiveServices(draft.vehicleType).filter((s) => s.type === 'base');
      draft.selectedBaseId = bases[0]?.id || '';
      rerender();
    });
  });

  document.querySelectorAll('[data-base-service]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.selectedBaseId = btn.dataset.baseService;
      rerender();
    });
  });

  document.querySelectorAll('[data-addon-service]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.addonService;
      if (draft.selectedAddonIds.includes(id)) {
        draft.selectedAddonIds = draft.selectedAddonIds.filter((x) => x !== id);
      } else {
        draft.selectedAddonIds.push(id);
      }
      rerender();
    });
  });

  document.querySelectorAll('[data-payment]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.paymentMethod = btn.dataset.payment;
      rerender();
    });
  });

  document.querySelectorAll('[data-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.timeSlot = btn.dataset.slot;
      rerender();
    });
  });

  document.getElementById('bk-date')?.addEventListener('change', async (e) => {
    draft.date = e.target.value;
    draft.timeSlot = '';
    try {
      await store.loadSlots(draft.date);
    } catch (err) {
      notify(err.message);
    }
    rerender();
  });

  // Interactive map pin placement
  const mapBox = document.getElementById('bk-map-box');
  if (mapBox) {
    mapBox.addEventListener('click', (e) => {
      const rect = mapBox.getBoundingClientRect();
      const px = Math.min(94, Math.max(6, ((e.clientX - rect.left) / rect.width) * 100));
      const py = Math.min(90, Math.max(12, ((e.clientY - rect.top) / rect.height) * 100));
      const lat = BRAND_CONFIG.defaultCoords.lat + ((50 - py) * 0.00055);
      const lng = BRAND_CONFIG.defaultCoords.lng + ((px - 50) * 0.00065);
      draft.coords = { lat, lng, pinX: px, pinY: py };
      const pin = document.getElementById('bk-map-pin');
      const label = document.getElementById('bk-coords-label');
      if (pin) {
        pin.style.left = `${px}%`;
        pin.style.top = `${py}%`;
      }
      if (label) {
        label.textContent = `VELACHERY ZONE · ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      }
    });
  }

  document.getElementById('bk-gps-btn')?.addEventListener('click', () => {
    if (!navigator.geolocation) {
      notify('GPS unavailable in this browser — enter address manually.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        draft.coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          pinX: 50,
          pinY: 50,
        };
        const label = document.getElementById('bk-coords-label');
        if (label) {
          label.textContent = `GPS PIN · ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`;
        }
        notify('Current GPS coordinates captured.');
      },
      () => notify('GPS permission denied or unavailable — use manual pin & address.')
    );
  });

  document.querySelectorAll('[data-step-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      saveInputs();
      draft.step = Number(btn.dataset.stepJump);
      rerender();
    });
  });

  document.querySelector('[data-step-prev]')?.addEventListener('click', () => {
    saveInputs();
    draft.step = Math.max(1, draft.step - 1);
    rerender();
  });

  document.querySelector('[data-step-next]')?.addEventListener('click', async () => {
    saveInputs();
    if (draft.step === 2 && !draft.selectedBaseId) {
      notify('Please pick a base wash service to continue.');
      return;
    }
    if (draft.step === 3) {
      const cleanPhone = draft.mobile.replace(/\D/g, '');
      if (!draft.customerName.trim() || cleanPhone.length < 10 || !draft.vehicleModel.trim() || !draft.address.trim()) {
        notify('Please enter your name, 10-digit mobile number, vehicle model, and address.');
        return;
      }
      try {
        await store.loadSlots(draft.date);
      } catch (err) {
        notify(err.message);
      }
    }
    if (draft.step === 4 && (!draft.date || !draft.timeSlot)) {
      notify('Please choose an available date and time slot.');
      return;
    }
    draft.step = Math.min(5, draft.step + 1);
    rerender();
  });

  document.getElementById('bk-submit-btn')?.addEventListener('click', async () => {
    saveInputs();
    if (!draft.waterAcknowledged) {
      notify('Please confirm the water availability requirement before submitting.');
      return;
    }
    const submitBtn = document.getElementById('bk-submit-btn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';
    }
    try {
      const booking = await store.createBooking({
        customerName: draft.customerName,
        mobile: draft.mobile,
        vehicleType: draft.vehicleType,
        vehicleModel: draft.vehicleModel,
        registration: draft.registration,
        serviceIds: [draft.selectedBaseId, ...draft.selectedAddonIds].filter(Boolean),
        date: draft.date,
        timeSlot: draft.timeSlot,
        address: draft.address,
        landmark: draft.landmark,
        coords: draft.coords ? { lat: draft.coords.lat, lng: draft.coords.lng } : null,
        instructions: draft.instructions,
        paymentMethod: draft.paymentMethod,
        waterAcknowledged: draft.waterAcknowledged,
      });
      submittedBooking = booking;
      notify(`Booking request ${booking.ref} submitted (Pending Approval).`);
      rerender();
    } catch (err) {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Booking Request';
      }
      notify(err.message);
    }
  });

  document.getElementById('bk-new-btn')?.addEventListener('click', () => {
    resetBookingWizard();
    rerender();
  });

  document.querySelector('[data-track-prefill]')?.addEventListener('click', (e) => {
    const [ref, mobile] = e.currentTarget.dataset.trackPrefill.split('|');
    onTrackPrefill(ref, mobile);
  });
}

function escapeHtml(str = '') {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function escapeAttr(str = '') {
  return escapeHtml(str);
}
