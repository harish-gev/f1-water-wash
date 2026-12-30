/**
 * F1 Water Wash — Public REST API Client Layer
 * Strictly public customer endpoints only. Admin operations live exclusively
 * inside the server-gated private operations console.
 */

const API_BASE = '/api/v1';

export class ApiClientError extends Error {
  constructor(message, code = 'API_ERROR', status = 0, details = null) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body = null } = {}) {
  const headers = {};
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiClientError(
      'Unable to reach the service right now. Please try again in a moment.',
      'NETWORK_ERROR',
      0
    );
  }

  if (res.status === 204) return null;

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = data?.error || {};
    throw new ApiClientError(
      err.message || `Request failed (${res.status})`,
      err.code || 'HTTP_ERROR',
      res.status,
      err.details || null
    );
  }
  return data;
}

export const api = {
  health: () => request('/health'),
  getConfig: () => request('/config'),
  getServices: (vehicleType = null) =>
    request(vehicleType ? `/services?vehicle_type=${encodeURIComponent(vehicleType)}` : '/services'),
  getGallery: (category = null) =>
    request(category ? `/gallery?category=${encodeURIComponent(category)}` : '/gallery'),
  getFaqs: () => request('/faqs'),
  getSlots: (dateIso) => request(`/slots?date=${encodeURIComponent(dateIso)}`),

  createBooking: (payload) =>
    request('/bookings', { method: 'POST', body: payload }),
  lookupBooking: (ref, mobile) =>
    request('/bookings/lookup', { method: 'POST', body: { ref, mobile } }),
  requestCancellation: (ref, mobile, reason) =>
    request(`/bookings/${encodeURIComponent(ref)}/cancellation-requests`, {
      method: 'POST',
      body: { mobile, reason },
    }),
  requestReschedule: (ref, mobile, newDate, newTimeSlot, reason) =>
    request(`/bookings/${encodeURIComponent(ref)}/reschedule-requests`, {
      method: 'POST',
      body: { mobile, newDate, newTimeSlot, reason },
    }),
};
