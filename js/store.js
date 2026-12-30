/**
 * F1 Water Wash — Public Frontend Reactive Store
 * Hydrates public services, gallery, FAQs, and live slots from /api/v1.
 * Zero admin tokens, zero admin routes, zero mock persistence.
 */

import { api } from './api.js';
import { INITIAL_SERVICES, INITIAL_FAQS, GALLERY_ITEMS } from './data.js';

const state = {
  backendOnline: false,
  apiError: '',
  services: structuredClone(INITIAL_SERVICES),
  gallery: structuredClone(GALLERY_ITEMS),
  faqs: structuredClone(INITIAL_FAQS),
  slotsByDate: {},
};

const listeners = new Set();

function notifyListeners() {
  listeners.forEach((fn) => fn(state));
}

export const store = {
  getState: () => state,
  subscribe: (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  async hydratePublic() {
    try {
      const [srvRes, galRes, faqRes] = await Promise.all([
        api.getServices(),
        api.getGallery(),
        api.getFaqs(),
      ]);
      state.backendOnline = true;
      state.apiError = '';
      if (Array.isArray(srvRes?.services)) state.services = srvRes.services;
      if (Array.isArray(galRes?.items)) state.gallery = galRes.items;
      if (Array.isArray(faqRes?.faqs)) state.faqs = faqRes.faqs;
    } catch (err) {
      state.backendOnline = false;
      state.apiError = err.message || 'Service unavailable';
    }
    notifyListeners();
  },

  async loadSlots(dateIso) {
    try {
      const res = await api.getSlots(dateIso);
      state.slotsByDate[dateIso] = res.slots || [];
      state.backendOnline = true;
      notifyListeners();
      return state.slotsByDate[dateIso];
    } catch (err) {
      state.backendOnline = false;
      state.apiError = err.message;
      throw err;
    }
  },

  getActiveServices(vehicleType = null) {
    return state.services.filter((s) => {
      if (s.active === false) return false;
      if (!vehicleType) return true;
      return s.category === vehicleType || s.category === 'both';
    });
  },

  getSlotStatus(dateIso, timeSlot) {
    const list = state.slotsByDate[dateIso] || [];
    const hit = list.find((item) => item.timeSlot === timeSlot);
    if (!hit) return { status: 'available', pendingCount: 0, reason: '' };
    return hit;
  },

  async createBooking(payload) {
    const booking = await api.createBooking(payload);
    await this.loadSlots(payload.date).catch(() => {});
    return booking;
  },

  lookupBooking(ref, mobile) {
    return api.lookupBooking(ref, mobile);
  },

  requestCancellation(ref, mobile, reason) {
    return api.requestCancellation(ref, mobile, reason);
  },

  requestReschedule(ref, mobile, newDate, newTimeSlot, reason) {
    return api.requestReschedule(ref, mobile, newDate, newTimeSlot, reason);
  },
};
