// Store-wide defaults. Anything here can be overridden at runtime by the admin
// (Admin -> Settings), which saves the overrides in the database.
// To reuse this project for another shop, change the values below (or just edit
// them in the Admin -> Settings page) - no other code needs to change.
export const defaultStoreConfig = {
  storeName: 'My Store',
  tagline: 'Shop your favourites, pay when it arrives',
  logoUrl: '',
  primaryColor: '#2563eb',
  currencySymbol: '₹',
  deliveryFee: 0,
  supportText: '',
  bannerIntervalSeconds: 5, // how long each homepage banner stays before sliding to the next
  // Shown on the Contact page (all optional; leave empty to hide). mapEmbedUrl is the https address from the
  // map provider's "Embed a map" option (OpenStreetMap, Google Maps...). Editable in Admin -> Settings.
  contactPhone: '',
  contactEmail: '',
  storeAddress: '',
  openingHours: '',
  mapEmbedUrl: '',
  // The "Track your order" widget (profile page, /track page and footer link). Editable in Admin -> Settings.
  showOrderTracking: true,
  // Checkout: the customer can pick a delivery day (from tomorrow up to maxDeliveryDays ahead) and a time slot.
  // Read-only for the admin screens; change them here.
  maxDeliveryDays: 30,
  deliverySlots: [
    { id: 'morning', label: 'Morning (9 am - 12 pm)' },
    { id: 'afternoon', label: 'Afternoon (12 pm - 4 pm)' },
    { id: 'evening', label: 'Evening (4 pm - 8 pm)' },
  ],
};

// How many categories can be shown as links in the shop's top menu (the rest stay reachable from the homepage).
export const MAX_MENU_CATEGORIES = 5;

// Order lifecycle. Order of this array is the order an order moves forward in.
export const ORDER_STATUSES = [
  'placed',
  'confirmed',
  'packed',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

// What the customer reads for each status.
export const ORDER_STATUS_LABELS = {
  placed: 'Placed',
  confirmed: 'Confirmed',
  packed: 'Packed',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

// The normal path of an order, in order (everything except "cancelled"). Shown as the steps of the order tracker.
export const TRACKING_STEPS = ORDER_STATUSES.filter((s) => s !== 'cancelled');

// A customer (or admin) can cancel until the order is out for delivery.
export const CANCELLABLE_STATUSES = ['placed', 'confirmed', 'packed'];

// Only cash on delivery for now. Add new methods here when you add a payment module.
export const PAYMENT_METHODS = ['COD'];
