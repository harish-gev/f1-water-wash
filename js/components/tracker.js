/**
 * Track Booking Component — Reference + Mobile verification via real FastAPI backend
 * Includes Cancellation & Rescheduling requests per Project Documentation v1.4 Section 7
 */
import { TIME_SLOTS, formatPrice, formatDateReadable, getOffsetDateISO } from '../data.js';
import { store } from '../store.js';
import { icons } from '../icons.js';

let refInput = '';
let mobileInput = '';
let currentResult = null;
let lookupError = '';
let isLoading = false;
let activeAction = null; // 'cancel' | 'reschedule' | null

export async function prefillTracker(ref, mobile) {
  refInput = ref;
  mobileInput = mobile;
  activeAction = null;
  lookupError = '';
  isLoading = true;
  try {
    currentResult = await store.lookupBooking(ref, mobile);
  } catch (err) {
    currentResult = null;
    lookupError = err.message || 'No matching booking found for that reference and mobile number.';
  } finally {
    isLoading = false;
  }
}

export function renderTrackerSection() {
  return `
    <div class="container container-narrow">
      <div class="section-header">
        <span class="eyebrow">Booking Lookup</span>
        <h2 class="heading-display">Track Your <span class="text-red-on-dark">Wash Status</span></h2>
        <p class="lead">Enter both your <strong>Booking Reference</strong> and <strong>Mobile Number</strong> to securely inspect live status, locked price snapshot, or request a reschedule/cancellation.</p>
      </div>

      <form id="tracker-form" class="card-dark" style="padding:var(--space-6); border-top:3px solid var(--color-red-primary);">
        <div class="form-grid form-grid-2">
          <div class="field">
            <label class="field-label" for="tr-ref">Booking Reference *</label>
            <input id="tr-ref" class="input input-dark mono" type="text" value="${refInput}" placeholder="e.g., F1W-2026-101" required />
          </div>
          <div class="field">
            <label class="field-label" for="tr-mobile">Mobile Number *</label>
            <input id="tr-mobile" class="input input-dark mono" type="tel" maxlength="10" value="${mobileInput}" placeholder="e.g., 9876543210" required />
          </div>
        </div>
        <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-3); margin-top:var(--space-5);">
          <button type="button" class="btn btn-outline-light btn-sm" id="tr-fill-demo">
            Try Seeded Demo (F1W-2026-101)
          </button>
          <button type="submit" class="btn btn-primary btn-angled" ${isLoading ? 'disabled' : ''}>
            ${icons.search(15)} ${isLoading ? 'Checking...' : 'Find Booking'}
          </button>
        </div>
      </form>

      ${lookupError ? `
        <div class="notice-box notice-box-dark" style="margin-top:var(--space-5);">
          ${icons.alertCircle(18)}
          <span>${lookupError}</span>
        </div>
      ` : ''}

      ${currentResult ? renderTrackerCard(currentResult) : ''}
    </div>
  `;
}

function renderTrackerCard(b) {
  const stepIndex =
    b.status === 'Completed' ? 4 :
    b.status === 'In Progress' ? 3 :
    ['Confirmed', 'Cancellation Requested'].includes(b.status) ? 2 :
    ['Cancelled', 'Rejected'].includes(b.status) ? 0 : 1;

  const canModify = !['Completed', 'Cancelled', 'Rejected'].includes(b.status) && !b.pendingRequest;

  return `
    <div class="tracker-result">
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:var(--space-4);">
        <div>
          <span style="font-size:var(--text-xs); text-transform:uppercase; letter-spacing:0.12em; color:var(--color-white-dim);">Reference</span>
          <div class="mono" style="font-size:1.5rem; font-weight:800; color:var(--color-white-pure);">${b.ref}</div>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:0.5rem;">
          <span class="badge ${b.status === 'Confirmed' || b.status === 'Completed' ? 'badge-white' : 'badge-red'}">${b.status}</span>
          <span class="badge badge-outline-light">Comm: ${b.communicationStatus}</span>
        </div>
      </div>

      <div class="status-timeline">
        <div class="timeline-step ${stepIndex >= 1 ? 'reached' : ''}"><strong>01. Requested</strong><br/>Pending Approval</div>
        <div class="timeline-step ${stepIndex >= 2 ? 'reached' : ''}"><strong>02. Confirmed</strong><br/>Admin Approved</div>
        <div class="timeline-step ${stepIndex >= 3 ? 'reached' : ''}"><strong>03. In Progress</strong><br/>Doorstep Wash</div>
        <div class="timeline-step ${stepIndex >= 4 ? 'reached' : ''}"><strong>04. Completed</strong><br/>Finished</div>
      </div>

      <div class="form-grid form-grid-2" style="font-size:var(--text-sm); color:var(--color-white-muted); gap:var(--space-3);">
        <div><strong style="color:#fff;">Customer:</strong> ${b.customerName}</div>
        <div><strong style="color:#fff;">Vehicle:</strong> ${b.vehicleType.toUpperCase()} · ${b.vehicleModel}</div>
        <div><strong style="color:#fff;">Appointment:</strong> ${formatDateReadable(b.date)} · ${b.timeSlot}</div>
        <div><strong style="color:#fff;">Payment:</strong> ${b.paymentMethod} (${b.paymentStatus})</div>
        <div><strong style="color:#fff;">Services Snapshot:</strong> ${b.servicesSnapshot.map((s) => `${s.name} (${formatPrice(s.price)})`).join(', ')}</div>
        <div><strong style="color:#fff;">Total Snapshot:</strong> ${formatPrice(b.totalSnapshot)}</div>
      </div>

      ${b.pendingRequest ? `
        <div class="notice-box notice-box-dark" style="margin-top:var(--space-5);">
          ${icons.clock(18)}
          <div>
            <strong>Pending Admin Review:</strong>
            ${b.pendingRequest.type === 'cancel'
              ? `Cancellation request submitted ("${b.pendingRequest.reason}"). Original appointment stays active until approved.`
              : `Reschedule requested for ${formatDateReadable(b.pendingRequest.newDate)} at ${b.pendingRequest.newTimeSlot}. Original slot stays active until approved.`}
          </div>
        </div>
      ` : ''}

      ${b.adminNote ? `
        <p style="margin-top:var(--space-4); font-size:var(--text-xs); color:var(--color-white-dim);">
          <strong style="color:#fff;">Admin Note:</strong> ${b.adminNote}
        </p>
      ` : ''}

      ${canModify ? `
        <div style="display:flex; flex-wrap:wrap; gap:var(--space-3); margin-top:var(--space-6); padding-top:var(--space-5); border-top:1px solid var(--color-border-dark);">
          <button type="button" class="btn btn-outline-light btn-sm" id="tr-btn-resched">${icons.calendar(15)} Request Reschedule</button>
          <button type="button" class="btn btn-primary btn-sm" id="tr-btn-cancel">${icons.close(15)} Request Cancellation</button>
        </div>
      ` : ''}

      ${activeAction === 'cancel' ? `
        <form id="tr-cancel-form" style="margin-top:var(--space-5); padding:var(--space-4); background:var(--color-black-elevated); border:1px solid var(--color-red-primary);">
          <div class="field" style="margin-bottom:var(--space-3);">
            <label class="field-label" for="tr-cancel-reason">Cancellation Reason</label>
            <input id="tr-cancel-reason" class="input input-dark" type="text" placeholder="Optional reason for cancellation" />
          </div>
          <div style="display:flex; gap:var(--space-2);">
            <button type="submit" class="btn btn-primary btn-sm">Submit Cancellation Request</button>
            <button type="button" class="btn btn-outline-light btn-sm" id="tr-action-dismiss">Cancel</button>
          </div>
        </form>
      ` : ''}

      ${activeAction === 'reschedule' ? `
        <form id="tr-resched-form" style="margin-top:var(--space-5); padding:var(--space-4); background:var(--color-black-elevated); border:1px solid var(--color-red-primary);">
          <div class="form-grid form-grid-2" style="margin-bottom:var(--space-3);">
            <div class="field">
              <label class="field-label" for="tr-new-date">New Preferred Date</label>
              <input id="tr-new-date" class="input input-dark" type="date" min="${getOffsetDateISO(0)}" value="${getOffsetDateISO(2)}" required />
            </div>
            <div class="field">
              <label class="field-label" for="tr-new-slot">New Time Slot</label>
              <select id="tr-new-slot" class="select select-dark">
                ${TIME_SLOTS.map((s) => `<option value="${s}">${s}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field" style="margin-bottom:var(--space-3);">
            <label class="field-label" for="tr-resched-reason">Reason (Optional)</label>
            <input id="tr-resched-reason" class="input input-dark" type="text" placeholder="e.g., Need morning slot instead" />
          </div>
          <div style="display:flex; gap:var(--space-2);">
            <button type="submit" class="btn btn-primary btn-sm">Submit Reschedule Request</button>
            <button type="button" class="btn btn-outline-light btn-sm" id="tr-action-dismiss">Cancel</button>
          </div>
        </form>
      ` : ''}
    </div>
  `;
}

export function bindTrackerEvents(rerender, notify) {
  document.getElementById('tr-fill-demo')?.addEventListener('click', async () => {
    refInput = 'F1W-2026-101';
    mobileInput = '9876543210';
    activeAction = null;
    lookupError = '';
    isLoading = true;
    rerender();
    try {
      currentResult = await store.lookupBooking(refInput, mobileInput);
    } catch (err) {
      currentResult = null;
      lookupError = err.message;
    } finally {
      isLoading = false;
      rerender();
    }
  });

  document.getElementById('tracker-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    refInput = document.getElementById('tr-ref').value.trim().toUpperCase();
    mobileInput = document.getElementById('tr-mobile').value.trim();
    activeAction = null;
    lookupError = '';
    isLoading = true;
    rerender();
    try {
      currentResult = await store.lookupBooking(refInput, mobileInput);
    } catch (err) {
      currentResult = null;
      lookupError = err.message;
    } finally {
      isLoading = false;
      rerender();
    }
  });

  document.getElementById('tr-btn-cancel')?.addEventListener('click', () => {
    activeAction = 'cancel';
    rerender();
  });

  document.getElementById('tr-btn-resched')?.addEventListener('click', () => {
    activeAction = 'reschedule';
    rerender();
  });

  document.getElementById('tr-action-dismiss')?.addEventListener('click', () => {
    activeAction = null;
    rerender();
  });

  document.getElementById('tr-cancel-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const reason = document.getElementById('tr-cancel-reason').value;
    try {
      currentResult = await store.requestCancellation(currentResult.ref, currentResult.mobile, reason);
      activeAction = null;
      notify(`Cancellation request sent for ${currentResult.ref}.`);
      rerender();
    } catch (err) {
      notify(err.message);
    }
  });

  document.getElementById('tr-resched-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const newDate = document.getElementById('tr-new-date').value;
    const newSlot = document.getElementById('tr-new-slot').value;
    const reason = document.getElementById('tr-resched-reason').value;
    try {
      currentResult = await store.requestReschedule(currentResult.ref, currentResult.mobile, newDate, newSlot, reason);
      activeAction = null;
      notify(`Reschedule request sent for ${currentResult.ref}.`);
      rerender();
    } catch (err) {
      notify(err.message);
    }
  });
}
