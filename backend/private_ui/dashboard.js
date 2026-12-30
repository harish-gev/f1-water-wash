/**
 * Private Operations Console (served ONLY behind server-side require_role('admin') gate).
 * Uses HttpOnly SameSite=Strict session cookies — zero tokens stored in JS storage.
 */
import { TIME_SLOTS, formatPrice, formatDateReadable, getOffsetDateISO } from '/js/data.js';
import { icons } from '/js/icons.js';

const adminBase = document.body.dataset.adminBase || '';
const root = document.getElementById('ops-root');

let activeTab = 'bookings';
let slotDate = getOffsetDateISO(1);
let state = {
  user: null,
  overview: { totalBookings: 0, pendingRequests: 0, confirmed: 0, completed: 0, paidRevenue: 0 },
  bookings: [],
  services: [],
  slots: [],
  logs: [],
};

async function apiReq(path, { method = 'GET', body = null } = {}) {
  const res = await fetch(`/api/v1${path}`, {
    method,
    credentials: 'same-origin',
    headers: body !== null ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 || res.status === 403) {
    window.location.href = `${adminBase}/login`;
    throw new Error('Unauthorized');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message || `Error ${res.status}`);
  return data;
}

function toast(msg) {
  let stack = document.getElementById('ops-toasts');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'ops-toasts';
    stack.className = 'toast-stack';
    document.body.appendChild(stack);
  }
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

async function hydrate() {
  const [me, ov, bk, sv, sl, log] = await Promise.all([
    apiReq('/admin/me'),
    apiReq('/admin/overview'),
    apiReq('/admin/bookings'),
    apiReq('/admin/services'),
    apiReq(`/slots?date=${encodeURIComponent(slotDate)}`),
    apiReq('/admin/activity-log'),
  ]);
  state = {
    user: me,
    overview: ov,
    bookings: bk.bookings || [],
    services: sv.services || [],
    slots: sl.slots || [],
    logs: log.activityLog || [],
  };
  render();
}

function renderBookingsTab() {
  return `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>Ref &amp; Customer</th><th>Vehicle &amp; Services</th><th>Slot &amp; Status</th><th>Comms &amp; Payment</th><th>Actions</th></tr>
        </thead>
        <tbody>
          ${state.bookings.map((b) => `
            <tr>
              <td>
                <div class="mono" style="font-weight:800;color:#fff;">${b.ref}</div>
                <div style="font-size:var(--text-xs);color:var(--color-white-muted);">${b.customerName}</div>
                <div class="mono" style="font-size:var(--text-xs);color:var(--color-white-dim);">${b.mobile}</div>
                <div style="font-size:0.7rem;color:var(--color-white-dim);margin-top:4px;max-width:200px;">${b.address}</div>
              </td>
              <td>
                <span class="badge ${b.vehicleType === 'bike' ? 'badge-red' : 'badge-white'}" style="margin-bottom:4px;">${b.vehicleType}</span>
                <div style="font-size:var(--text-xs);">${b.vehicleModel}</div>
                <div style="font-size:0.7rem;color:var(--color-white-dim);margin-top:4px;">${b.servicesSnapshot.map((s) => `${s.name} (${formatPrice(s.price)})`).join(', ')}</div>
                <div style="font-size:var(--text-xs);font-weight:700;margin-top:4px;">Snapshot: ${formatPrice(b.totalSnapshot)}</div>
              </td>
              <td>
                <div style="font-weight:700;font-size:var(--text-xs);">${formatDateReadable(b.date)}</div>
                <div style="color:var(--color-red-bright);font-weight:700;font-size:var(--text-xs);margin-bottom:6px;">${b.timeSlot}</div>
                <span class="badge badge-outline-light">${b.status}</span>
                ${b.pendingRequest ? `<div style="margin-top:6px;font-size:0.7rem;color:var(--color-red-bright);">Request: ${b.pendingRequest.type.toUpperCase()}</div>` : ''}
              </td>
              <td>
                <select class="select select-dark" style="padding:0.4rem 0.5rem;font-size:0.72rem;margin-bottom:6px;" data-comm="${b.ref}">
                  ${['Not Contacted', 'Contacted', 'Awaiting Response', 'Confirmed'].map((s) => `<option value="${s}" ${b.communicationStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
                <div style="display:flex;gap:4px;align-items:center;">
                  <span style="font-size:0.7rem;color:var(--color-white-dim);">${b.paymentMethod}</span>
                  <button type="button" class="badge ${b.paymentStatus === 'Paid' ? 'badge-white' : 'badge-red'}" data-pay="${b.ref}">${b.paymentStatus}</button>
                </div>
              </td>
              <td>
                <div style="display:flex;flex-direction:column;gap:6px;min-width:130px;">
                  ${b.pendingRequest ? `
                    <button type="button" class="btn btn-primary btn-sm" data-resolve="${b.ref}|${b.pendingRequest.id}|1">Approve Req</button>
                    <button type="button" class="btn btn-outline-light btn-sm" data-resolve="${b.ref}|${b.pendingRequest.id}|0">Reject Req</button>
                  ` : `
                    <button type="button" class="btn btn-light btn-sm" data-status="${b.ref}|Confirmed">Approve</button>
                    <button type="button" class="btn btn-outline-light btn-sm" data-status="${b.ref}|Completed">Complete</button>
                    <button type="button" class="btn btn-outline-light btn-sm" data-status="${b.ref}|Rejected">Reject</button>
                  `}
                  <div style="display:flex;gap:4px;margin-top:2px;">
                    <a href="tel:${b.mobile}" class="badge badge-outline-light">${icons.phone(11)} Call</a>
                    <a href="https://wa.me/91${b.mobile.replace(/\D/g, '')}" target="_blank" rel="noopener noreferrer" class="badge badge-outline-light">${icons.message(11)} Chat</a>
                  </div>
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderServicesTab() {
  return `
    <div class="table-wrap" style="margin-bottom:var(--space-6);">
      <table class="data-table">
        <thead><tr><th>Service</th><th>Category / Type</th><th>Price (INR)</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          ${state.services.map((s) => `
            <tr>
              <td><div style="font-weight:700;color:#fff;">${s.name}</div><div style="font-size:0.72rem;color:var(--color-white-dim);max-width:300px;">${s.description}</div></td>
              <td><span class="badge badge-outline-light">${s.category}</span> <span class="badge badge-dark">${s.type}</span></td>
              <td><input type="number" min="0" step="10" class="input input-dark mono" style="max-width:150px;padding:0.45rem;" id="price-${s.id}" value="${s.price ?? ''}" placeholder="Set by admin" /></td>
              <td><span class="badge ${s.active ? 'badge-white' : 'badge-red'}">${s.active ? 'Active' : 'Archived'}</span></td>
              <td><div style="display:flex;gap:6px;"><button type="button" class="btn btn-primary btn-sm" data-save-price="${s.id}">Save</button><button type="button" class="btn btn-outline-light btn-sm" data-toggle-srv="${s.id}">${s.active ? 'Archive' : 'Activate'}</button></div></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    <form id="new-srv-form" class="card-dark" style="padding:var(--space-5);border-top:3px solid var(--color-red-primary);">
      <h3 style="font-family:var(--font-display);font-size:1.3rem;text-transform:uppercase;margin-bottom:var(--space-4);">Add New Service</h3>
      <div class="form-grid form-grid-2" style="margin-bottom:var(--space-3);">
        <div class="field"><label class="field-label" for="ns-name">Name *</label><input id="ns-name" class="input input-dark" required /></div>
        <div class="field"><label class="field-label" for="ns-price">Price (INR)</label><input id="ns-price" class="input input-dark mono" type="number" min="0" step="10" /></div>
        <div class="field"><label class="field-label" for="ns-cat">Category</label><select id="ns-cat" class="select select-dark"><option value="car">Car</option><option value="bike">Bike</option><option value="both">Both</option></select></div>
        <div class="field"><label class="field-label" for="ns-type">Type</label><select id="ns-type" class="select select-dark"><option value="addon">Add-on</option><option value="base">Base</option></select></div>
      </div>
      <div class="field" style="margin-bottom:var(--space-3);"><label class="field-label" for="ns-desc">Description</label><input id="ns-desc" class="input input-dark" /></div>
      <button type="submit" class="btn btn-primary btn-sm">${icons.plus(14)} Create Service</button>
    </form>
  `;
}

function renderSlotsTab() {
  return `
    <div class="card-dark" style="padding:var(--space-6);">
      <div class="field" style="max-width:240px;margin-bottom:var(--space-5);">
        <label class="field-label" for="ops-slot-date">Manage Date</label>
        <input id="ops-slot-date" class="input input-dark" type="date" value="${slotDate}" />
      </div>
      <div class="slots-grid">
        ${TIME_SLOTS.map((slot) => {
          const info = state.slots.find((x) => x.timeSlot === slot) || { status: 'available' };
          const isBlocked = info.status === 'blocked';
          const isBooked = info.status === 'booked';
          return `<button type="button" class="slot-btn" style="background:${isBlocked ? '#d9141c' : isBooked ? '#fff' : '#1a1a1d'};color:${isBooked ? '#0c0c0d' : '#fff'};border-color:${isBlocked ? '#d9141c' : isBooked ? '#fff' : 'rgba(255,255,255,0.22)'};" data-block-slot="${slot}" ${isBooked ? 'disabled' : ''}><span>${slot}</span><span class="slot-meta">${isBlocked ? 'Blocked' : isBooked ? 'Confirmed' : 'Open'}</span></button>`;
        }).join('')}
      </div>
    </div>
  `;
}

function renderLogTab() {
  return `<div class="card-dark" style="padding:var(--space-5);"><ul style="display:flex;flex-direction:column;gap:0.65rem;">${state.logs.map((l) => `<li style="display:flex;gap:1rem;padding-bottom:0.6rem;border-bottom:1px solid var(--color-border-dark);font-size:var(--text-xs);"><span class="mono" style="color:var(--color-red-bright);white-space:nowrap;">${new Date(l.ts).toLocaleString('en-IN')}</span><span style="color:var(--color-white-muted);">${l.action}</span></li>`).join('')}</ul></div>`;
}

function render() {
  const ov = state.overview;
  root.innerHTML = `
    <div class="container">
      <div class="section-header section-header-split">
        <div>
          <span class="eyebrow">Operations Console · ${state.user?.email || ''}</span>
          <h1 class="heading-display">Dashboard</h1>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
          <a href="/" class="btn btn-outline-light btn-sm">View Public Site</a>
          <button type="button" class="btn btn-outline-light btn-sm" id="ops-export">${icons.download(14)} Export JSON</button>
          <button type="button" class="btn btn-primary btn-sm" id="ops-logout">Sign Out</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-val">${ov.totalBookings}</div><div class="kpi-lbl">Total Bookings</div></div>
        <div class="kpi-card"><div class="kpi-val" style="color:var(--color-red-bright);">${ov.pendingRequests}</div><div class="kpi-lbl">Pending / Requests</div></div>
        <div class="kpi-card"><div class="kpi-val">${ov.confirmed} / ${ov.completed}</div><div class="kpi-lbl">Confirmed / Done</div></div>
        <div class="kpi-card"><div class="kpi-val">₹${Number(ov.paidRevenue || 0).toLocaleString('en-IN')}</div><div class="kpi-lbl">Paid Revenue</div></div>
      </div>

      <div class="admin-tabs">
        ${['bookings', 'services', 'slots', 'log'].map((t) => `<button type="button" class="filter-tab ${activeTab === t ? 'active' : ''}" data-tab="${t}">${t}</button>`).join('')}
      </div>

      ${activeTab === 'bookings' ? renderBookingsTab() : ''}
      ${activeTab === 'services' ? renderServicesTab() : ''}
      ${activeTab === 'slots' ? renderSlotsTab() : ''}
      ${activeTab === 'log' ? renderLogTab() : ''}
    </div>
  `;

  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { activeTab = b.dataset.tab; render(); }));
  document.getElementById('ops-logout')?.addEventListener('click', async () => { await apiReq('/admin/logout', { method: 'POST' }); window.location.href = '/'; });
  document.getElementById('ops-export')?.addEventListener('click', async () => {
    const data = await apiReq('/admin/export');
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'f1-water-wash-backup.json'; a.click(); URL.revokeObjectURL(url);
    toast('Backup exported.');
  });
  document.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', async () => {
    const [ref, status] = b.dataset.status.split('|');
    try { await apiReq(`/admin/bookings/${encodeURIComponent(ref)}`, { method: 'PATCH', body: { status, ...(status === 'Confirmed' ? { communicationStatus: 'Confirmed' } : {}) } }); toast(`${ref} -> ${status}`); await hydrate(); } catch (e) { toast(e.message); }
  }));
  document.querySelectorAll('[data-comm]').forEach((s) => s.addEventListener('change', async () => {
    try { await apiReq(`/admin/bookings/${encodeURIComponent(s.dataset.comm)}`, { method: 'PATCH', body: { communicationStatus: s.value } }); toast('Communication updated.'); await hydrate(); } catch (e) { toast(e.message); }
  }));
  document.querySelectorAll('[data-pay]').forEach((b) => b.addEventListener('click', async () => {
    const cur = state.bookings.find((x) => x.ref === b.dataset.pay);
    const next = cur.paymentStatus === 'Paid' ? 'Unpaid' : 'Paid';
    try { await apiReq(`/admin/bookings/${encodeURIComponent(cur.ref)}`, { method: 'PATCH', body: { paymentStatus: next } }); toast(`Marked ${next}.`); await hydrate(); } catch (e) { toast(e.message); }
  }));
  document.querySelectorAll('[data-resolve]').forEach((b) => b.addEventListener('click', async () => {
    const [ref, reqId, flag] = b.dataset.resolve.split('|');
    try { await apiReq(`/admin/bookings/${encodeURIComponent(ref)}/requests/${encodeURIComponent(reqId)}/resolve`, { method: 'POST', body: { approve: flag === '1' } }); toast('Request resolved.'); await hydrate(); } catch (e) { toast(e.message); }
  }));
  document.querySelectorAll('[data-save-price]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.savePrice;
    const raw = document.getElementById(`price-${id}`).value.trim();
    try { await apiReq(`/admin/services/${encodeURIComponent(id)}`, { method: 'PATCH', body: raw === '' ? { clearPrice: true } : { price: Number(raw) } }); toast('Price saved.'); await hydrate(); } catch (e) { toast(e.message); }
  }));
  document.querySelectorAll('[data-toggle-srv]').forEach((b) => b.addEventListener('click', async () => {
    const srv = state.services.find((s) => s.id === b.dataset.toggleSrv);
    try { await apiReq(`/admin/services/${encodeURIComponent(srv.id)}`, { method: 'PATCH', body: { active: !srv.active } }); toast('Service updated.'); await hydrate(); } catch (e) { toast(e.message); }
  }));
  document.getElementById('new-srv-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = document.getElementById('ns-price').value.trim();
    try { await apiReq('/admin/services', { method: 'POST', body: { name: document.getElementById('ns-name').value.trim(), price: raw === '' ? null : Number(raw), category: document.getElementById('ns-cat').value, type: document.getElementById('ns-type').value, description: document.getElementById('ns-desc').value.trim() } }); toast('Service created.'); await hydrate(); } catch (err) { toast(err.message); }
  });
  document.getElementById('ops-slot-date')?.addEventListener('change', async (e) => { slotDate = e.target.value; await hydrate(); });
  document.querySelectorAll('[data-block-slot]').forEach((b) => b.addEventListener('click', async () => {
    try { await apiReq('/admin/blocked-slots/toggle', { method: 'POST', body: { date: slotDate, timeSlot: b.dataset.blockSlot } }); toast('Slot updated.'); await hydrate(); } catch (e) { toast(e.message); }
  }));
}

hydrate().catch(() => {});
