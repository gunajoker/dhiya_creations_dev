import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, default: '', maxlength: 3000 },
    price: { type: Number, required: true, min: 0 },
    image: { type: String, trim: true, default: '' }, // "/uploads/xyz.jpg" or a full URL
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    stock: { type: Number, required: true, min: 0, default: 0 },
    active: { type: Boolean, default: true }, // hidden from shoppers when false
    // Free-form extras (size, color, brand ...) so the same model fits any kind of shop.
    attributes: { type: Map, of: String, default: {} },
  },
  { timestamps: true }
);

productSchema.index({ name: 1 });
productSchema.index({ category: 1, active: 1 });

export const Product = mongoose.model('Product', productSchema);
