import mongoose from 'mongoose';

// A promotional slide shown in the homepage carousel.
const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: '', maxlength: 120 },
    subtitle: { type: String, trim: true, default: '', maxlength: 240 },
    image: { type: String, required: true, trim: true }, // "/uploads/xyz.jpg" or an https URL
    linkUrl: { type: String, trim: true, default: '' }, // where a click goes (optional)
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 }, // lower shows first
  },
  { timestamps: true }
);

export const Banner = mongoose.model('Banner', bannerSchema);
