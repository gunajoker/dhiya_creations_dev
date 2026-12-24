import mongoose from 'mongoose';
import { defaultStoreConfig } from '../config/storeConfig.js';

const settingSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  value: { type: mongoose.Schema.Types.Mixed, default: {} },
});

export const Setting = mongoose.model('Setting', settingSchema);

// Defaults from storeConfig.js, overridden by whatever the admin saved in the DB.
export async function getStoreSettings() {
  const doc = await Setting.findOne({ key: 'store' }).lean();
  return { ...defaultStoreConfig, ...(doc?.value || {}) };
}
