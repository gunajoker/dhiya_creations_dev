import mongoose from 'mongoose';

const oneDecimal = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 10) / 10 : v);

// The saving in percent shown on the product card ("40% OFF"). Always worked out here, never taken from a client.
export const discountPercent = (price, mrp) => (mrp > 0 && price >= 0 && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, default: '', maxlength: 3000 },
    price: { type: Number, required: true, min: 0 },
    image: { type: String, trim: true, default: '' }, // "/uploads/xyz.jpg" or a full URL
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    stock: { type: Number, required: true, min: 0, default: 0 },
    active: { type: Boolean, default: true }, // hidden from shoppers when false
    brand: { type: String, trim: true, default: '', maxlength: [60, 'Brand is too long (60 characters max)'] },
    // Colour variants, e.g. ["Blue", "White"].
    colors: {
      type: [{ type: String, trim: true, maxlength: [30, 'A colour name is too long (30 characters max)'] }],
      default: [],
      validate: { validator: (v) => v.length <= 10, message: 'At most 10 colours per product' },
    },
    // List price before the discount; 0 = none. When set it may not be lower than the price.
    mrp: { type: Number, default: 0, min: [0, 'MRP must be a number, 0 or more'] },
    discount: { type: Number, default: 0, min: 0, max: 100 }, // percent, computed from mrp and price before every save
    rating: { type: Number, default: 0, min: 0, max: 5, set: oneDecimal }, // 0 = not rated yet
    ratingCount: { type: Number, default: 0, min: 0, validate: { validator: Number.isInteger, message: 'Rating count must be a whole number' } },
    // Free-form details (Collar: Spread, Fabric: Cotton ...) so the same model fits any kind of shop.
    // They are the filter chips above the product list.
    attributes: { type: Map, of: String, default: {} },
  },
  { timestamps: true }
);

// Runs on create() and save() (the admin form, the Excel import and the seed all go through one of them).
productSchema.pre('validate', function () {
  const mrp = Number(this.mrp) || 0;
  if (mrp > 0 && Number.isFinite(this.price) && mrp < this.price) this.invalidate('mrp', 'MRP cannot be lower than the price');
  this.discount = discountPercent(this.price, mrp);
});

productSchema.index({ name: 1 });
productSchema.index({ category: 1, active: 1 });
// For the shop's filters and sort orders.
productSchema.index({ active: 1, brand: 1 });
productSchema.index({ active: 1, colors: 1 });
productSchema.index({ active: 1, price: 1 });
productSchema.index({ active: 1, discount: -1 });
productSchema.index({ active: 1, ratingCount: -1 });

export const Product = mongoose.model('Product', productSchema);
