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

// A customer (or admin) can cancel until the order is out for delivery.
export const CANCELLABLE_STATUSES = ['placed', 'confirmed', 'packed'];

// Only cash on delivery for now. Add new methods here when you add a payment module.
export const PAYMENT_METHODS = ['COD'];
