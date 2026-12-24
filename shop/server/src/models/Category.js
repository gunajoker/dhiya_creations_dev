import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true, maxlength: 60 },
    // Shown as a link in the top menu of the shop. At most MAX_MENU_CATEGORIES categories may have this on.
    showInMenu: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Category = mongoose.model('Category', categorySchema);
