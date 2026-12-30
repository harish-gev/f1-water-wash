/**
 * F1 Water Wash — Initial Seed Data & Configuration
 *
 * IMPORTANT (per Project Documentation v1.4):
 * - All service prices are strictly admin-controlled (no hardcoded final prices).
 *   When `price` is `null`, the UI displays "Set by admin". Admins can update prices
 *   live from the private operations console, and changes immediately reflect across
 *   Services and the Booking calculator.
 * - Placeholder phone / contact info is intentionally used until business assets
 *   are finalized. Swap values in `BRAND_CONFIG` below.
 */

export const BRAND_CONFIG = {
  name: 'F1 Water Wash',
  shortTag: 'Doorstep Vehicle Care',
  tagline: 'Precision doorstep car & bike wash engineered for a mirror finish.',
  serviceArea: 'Velachery & nearby areas, Chennai',
  workingHours: '7:00 AM – 8:00 PM',
  washDurationMinutes: 60,
  phonePlaceholder: 'To be announced (placeholder)',
  whatsappPlaceholder: 'Business WhatsApp pending setup',
  emailPlaceholder: 'hello@f1waterwash.example',
  defaultCoords: { lat: 12.9815, lng: 80.2180, label: 'Velachery, Chennai' },
  nearbyAreas: [
    'Velachery',
    'Vijayanagar',
    'Baby Nagar',
    'Tansi Nagar',
    'Dhandeeswaram',
    'Madipakkam (Nearby)',
    'Tharamani (Nearby)',
    'Adambakkam (Nearby)',
    'Pallikaranai (Border)',
  ],
  docVersion: '1.4',
};

export const TIME_SLOTS = [
  '07:00 AM', '08:00 AM', '09:00 AM', '10:00 AM',
  '11:00 AM', '12:00 PM', '01:00 PM', '02:00 PM',
  '03:00 PM', '04:00 PM', '05:00 PM', '06:00 PM',
  '07:00 PM',
];

export const INITIAL_SERVICES = [
  {
    id: 'srv-car-base',
    name: 'Normal Car Water Wash',
    category: 'car',
    type: 'base',
    price: null, // Managed by server-side pricing configuration
    durationMin: 60,
    active: true,
    description: 'High-pressure exterior rinse, wheel & arch flush, microfiber hand wash, and streak-free drying at your doorstep.',
    highlights: ['Exterior pressure rinse', 'Wheel arch & alloy flush', 'Microfiber towel finish'],
    image: './assets/images/car-wash.jpg',
  },
  {
    id: 'srv-bike-base',
    name: 'Normal Bike Water Wash',
    category: 'bike',
    type: 'base',
    price: null, // Admin-controlled
    durationMin: 60,
    active: true,
    description: 'Careful pressure wash covering fairing, tank, engine fins, spokes, and rims with soft-cloth drying.',
    highlights: ['Gentle paint-safe pressure', 'Engine & wheel degrease rinse', 'Streak-free cloth dry'],
    image: './assets/images/bike-wash.jpg',
  },
  {
    id: 'srv-foam-addon',
    name: 'Foam Wash',
    category: 'both',
    type: 'addon',
    price: null, // Admin-controlled
    durationMin: 15,
    active: true,
    description: 'Thick pH-neutral snow foam blanket lifts road grit before contact washing for swirl-free gloss.',
    highlights: ['Dense clinging foam', 'Lifts abrasive dust safely'],
    image: './assets/images/foam-wash.jpg',
  },
  {
    id: 'srv-dashboard-addon',
    name: 'Dashboard Cleaning',
    category: 'car',
    type: 'addon',
    price: null, // Admin-controlled
    durationMin: 15,
    active: true,
    description: 'Precision wipe-down and matte dressing for dashboard, center console, air vents, and door trims.',
    highlights: ['Dust-free console & vents', 'Non-greasy matte finish'],
    image: './assets/images/interior-detail.jpg',
  },
  {
    id: 'srv-vacuum-addon',
    name: 'Vacuum Cleaning',
    category: 'car',
    type: 'addon',
    price: null, // Admin-controlled
    durationMin: 20,
    active: true,
    description: 'Battery-powered cabin vacuuming across seats, footwells, mats, and tight seat-rail crevices.',
    highlights: ['Deep carpet & mat lift', 'Cordless battery suction'],
    image: './assets/images/interior-detail.jpg',
  },
  {
    id: 'srv-chain-addon',
    name: 'Chain Lubrication',
    category: 'bike',
    type: 'addon',
    price: null, // Admin-controlled
    durationMin: 15,
    active: true,
    description: 'Targeted chain wipe-down and protective lube application after drying to reduce wear and noise.',
    highlights: ['Post-wash moisture purge', 'Smooth silent drive'],
    image: './assets/images/bike-wash.jpg',
  },
];

export const INITIAL_FAQS = [
  {
    id: 'faq-water',
    question: 'Do I need to provide water?',
    answer: 'Yes. Customers must provide access to a suitable water connection at the washing location.',
    highlight: true,
  },
  {
    id: 'faq-electricity',
    question: 'Do I need to provide electricity?',
    answer: 'No. Our washing equipment operates using cordless battery power — zero plug point needed.',
    highlight: true,
  },
  {
    id: 'faq-duration',
    question: 'How long does a wash take?',
    answer: 'Plan approximately one hour per wash booking initially. Optional add-ons may add brief extra time confirmed by our admin.',
  },
  {
    id: 'faq-confirmation',
    question: 'Is my booking confirmed immediately?',
    answer: 'No. Your request remains in Pending Approval status until the F1 Water Wash admin checks slot availability, contacts you via WhatsApp or phone, and approves it.',
  },
  {
    id: 'faq-guest',
    question: 'Can I book without creating an account?',
    answer: 'Yes. Guests can book in under two minutes with no login required, then track status using the Booking Reference plus Mobile Number.',
  },
  {
    id: 'faq-cancel',
    question: 'Can I request cancellation or rescheduling?',
    answer: 'Yes. Submit a cancellation or reschedule request through Track Booking. Your current appointment stays active until the admin approves the change.',
  },
  {
    id: 'faq-payment',
    question: 'Which payment methods are available?',
    answer: 'UPI and cash are planned initially. Payment is collected at service time and tracked manually by our admin.',
  },
  {
    id: 'faq-pricing',
    question: 'How are service prices determined?',
    answer: 'All base wash and add-on prices are set and updated directly by the admin. Each booking saves a snapshot of the service names and prices at booking time so later updates never change historical bookings.',
  },
];

export const GALLERY_ITEMS = [
  {
    id: 'gal-1',
    category: 'car',
    title: 'Obsidian Gloss Paint Reset',
    subtitle: 'Exterior pressure wash & snow foam rinse',
    image: './assets/images/before-after.jpg',
    isSplitDemo: true,
    beforeLabel: 'Before: Road Dust',
    afterLabel: 'After: Mirror Finish',
  },
  {
    id: 'gal-2',
    category: 'car',
    title: 'Crimson Sedan Precision Rinse',
    subtitle: 'High-pressure doorstep water wash',
    image: './assets/images/car-wash.jpg',
  },
  {
    id: 'gal-3',
    category: 'car',
    title: 'pH-Neutral Snow Foam Stage',
    subtitle: 'Optional Foam Wash add-on',
    image: './assets/images/foam-wash.jpg',
  },
  {
    id: 'gal-4',
    category: 'bike',
    title: 'Sport Bike Wet-Asphalt Finish',
    subtitle: 'Bike water wash & chain lubrication',
    image: './assets/images/bike-wash.jpg',
  },
  {
    id: 'gal-5',
    category: 'car',
    title: 'Matte Interior Cockpit Refresh',
    subtitle: 'Dashboard cleaning & battery vacuum',
    image: './assets/images/interior-detail.jpg',
  },
  {
    id: 'gal-6',
    category: 'bike',
    title: 'Precision Chain & Rim Care',
    subtitle: 'Optional Chain Lubrication add-on',
    image: './assets/images/bike-wash.jpg',
    focalPos: '68% 72%',
  },
];

export const POLICIES = {
  privacy: {
    title: 'Privacy Policy',
    updated: '29 December 2026 (Draft v1.4)',
    sections: [
      { h: 'Information We Collect', p: 'Name, mobile number, vehicle category/model, optional registration number, service address, optional map coordinates, and booking instructions submitted during guest booking.' },
      { h: 'Access Restrictions', p: 'Customer phone numbers and exact addresses are restricted to authorized F1 Water Wash administrators and the relevant customer verified via Booking Reference + Mobile Number.' },
      { h: 'Local Prototype Storage', p: 'This frontend preview stores sample bookings and admin edits solely in your browser localStorage. No personal data is transmitted externally.' },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    updated: '29 December 2026 (Draft v1.4)',
    sections: [
      { h: 'Booking Requests', p: 'Submitting a booking creates a Pending Approval request — not a confirmed appointment. Admin approval is required after verifying slot capacity and customer contact.' },
      { h: 'Customer Water Requirement', p: 'Customers must provide access to a suitable water connection at the service location. Our equipment runs on battery power, so electricity is not required.' },
      { h: 'Dynamic Pricing', p: 'All prices are set directly by F1 Water Wash. Each booking locks a snapshot of selected service names and prices at submission time.' },
    ],
  },
  cancellation: {
    title: 'Cancellation & Rescheduling Policy',
    updated: '29 December 2026 (Draft v1.4)',
    sections: [
      { h: 'Request Process', p: 'Cancellation and reschedule requests are submitted from Track Booking using Booking Reference + Mobile Number and require admin review.' },
      { h: 'Active Slot Protection', p: 'An existing booking remains active until cancellation or rescheduling is approved. Completed, cancelled, or rejected bookings cannot be cancelled.' },
      { h: 'Pending Finalization', p: 'Exact cancellation cutoff times, refund terms, and rescheduling limits remain subject to final business approval before launch.' },
    ],
  },
  refund: {
    title: 'Refund Policy',
    updated: '29 December 2026 (Draft v1.4)',
    sections: [
      { h: 'Payment Model', p: 'Payments via UPI or cash are collected manually after/during service confirmation. No automated online payment gateway is active in v1.4.' },
      { h: 'Refund Terms', p: 'Since payment is tracked manually, any adjustment or refund is coordinated directly by the admin over phone or WhatsApp. Final refund policy windows are pending business sign-off.' },
    ],
  },
};

export const INITIAL_BOOKINGS = [
  {
    ref: 'F1W-2026-101',
    createdAt: '2026-12-29T08:15:00+05:30',
    customerName: 'Arjun Karthik',
    mobile: '9876543210',
    vehicleType: 'car',
    vehicleModel: 'Compact SUV (Example)',
    registration: 'TN09AB1234',
    servicesSnapshot: [
      { id: 'srv-car-base', name: 'Normal Car Water Wash', price: null },
      { id: 'srv-foam-addon', name: 'Foam Wash', price: null },
    ],
    totalSnapshot: null,
    date: getOffsetDateISO(1),
    timeSlot: '09:00 AM',
    address: '14, 2nd Main Road, Vijayanagar, Velachery, Chennai',
    landmark: 'Near main park gate',
    coords: { lat: 12.9789, lng: 80.2206 },
    paymentMethod: 'UPI',
    paymentStatus: 'Unpaid',
    paymentNote: '',
    status: 'Pending',
    communicationStatus: 'Not Contacted',
    instructions: 'Ground floor covered parking; tap available beside pillar.',
    adminNote: 'Sample demo booking for Track Booking verification.',
    pendingRequest: null,
  },
  {
    ref: 'F1W-2026-102',
    createdAt: '2026-12-29T09:00:00+05:30',
    customerName: 'Divya Menon',
    mobile: '9840123456',
    vehicleType: 'bike',
    vehicleModel: 'Street Sport 250 (Example)',
    registration: '',
    servicesSnapshot: [
      { id: 'srv-bike-base', name: 'Normal Bike Water Wash', price: null },
      { id: 'srv-chain-addon', name: 'Chain Lubrication', price: null },
    ],
    totalSnapshot: null,
    date: getOffsetDateISO(1),
    timeSlot: '11:00 AM',
    address: '28, Baby Nagar 3rd Street, Velachery, Chennai',
    landmark: 'Opposite community hall',
    coords: { lat: 12.9841, lng: 80.2148 },
    paymentMethod: 'Cash',
    paymentStatus: 'Unpaid',
    paymentNote: '',
    status: 'Confirmed',
    communicationStatus: 'Confirmed',
    instructions: 'Side courtyard tap connection ready.',
    adminNote: 'Water access verified over call.',
    pendingRequest: null,
  },
];

export const INITIAL_BLOCKED_SLOTS = [
  { date: getOffsetDateISO(1), timeSlot: '01:00 PM', reason: 'Equipment recharge & transit buffer' },
];

export function getOffsetDateISO(daysFromToday = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatPrice(price) {
  if (price === null || price === undefined || price === '' || Number.isNaN(Number(price))) {
    return 'Set by admin';
  }
  return `₹${Number(price).toLocaleString('en-IN')}`;
}

export function formatDateReadable(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
