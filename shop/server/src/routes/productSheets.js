// Bulk product tools for the admin: download all products as Excel, download an empty template,
// and import an Excel file (creates new products, updates ones with the same name).
// Mounted at /api/products/admin (before /api/products so "admin" is never read as a product id).
import { Router } from 'express';
import ExcelJS from 'exceljs';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { uploadSheet } from '../middleware/upload.js';
import { MAX_MENU_CATEGORIES } from '../config/storeConfig.js';
import { HttpError, asyncHandler, escapeRegex, str } from '../utils/http.js';
import { isAttrName, loadVocabulary, makeCanon } from '../utils/vocabulary.js';

const router = Router();
router.use(requireAuth, requireAdmin);

const MAX_ROWS = 1000;
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// Same columns for export, template and import, so a downloaded file can be edited and uploaded again.
const COLUMNS = [
  { header: 'Name', key: 'name', width: 30 },
  { header: 'Description', key: 'description', width: 46 },
  { header: 'Price', key: 'price', width: 10 },
  { header: 'Stock', key: 'stock', width: 8 },
  { header: 'Category', key: 'category', width: 18 },
  { header: 'Brand', key: 'brand', width: 18 },
  { header: 'MRP', key: 'mrp', width: 10 },
  { header: 'Colours', key: 'colors', width: 22 },
  { header: 'Rating', key: 'rating', width: 8 },
  { header: 'Rating count', key: 'ratingCount', width: 13 },
  { header: 'Attributes', key: 'attributes', width: 46 },
  { header: 'Image URL', key: 'image', width: 40 },
  { header: 'Active', key: 'active', width: 8 },
];

// Filter details as one cell of text: "Collar: Spread; Fabric: Cotton" (and back again on import).
const attributesText = (attrs) => Object.entries(attrs || {}).map(([k, v]) => `${k}: ${v}`).join('; ');
function readAttributes(text) {
  const out = {};
  for (const part of text.split(';').map((p) => p.trim()).filter(Boolean)) {
    const at = part.indexOf(':');
    const name = at < 0 ? '' : part.slice(0, at).trim();
    const value = at < 0 ? '' : part.slice(at + 1).trim();
    if (!name || !value) throw new HttpError(400, 'Attributes must look like "Collar: Spread; Fabric: Cotton"');
    if (name.length > 40 || !isAttrName(name)) throw new HttpError(400, `Attribute name "${name.slice(0, 40)}" is not allowed (40 characters max, no dot or $ sign)`);
    if (value.length > 100) throw new HttpError(400, `Attribute "${name}" is too long (100 characters max)`);
    out[name] = value;
  }
  return out;
}

function sendWorkbook(res, wb, filename) {
  res.setHeader('Content-Type', XLSX);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return wb.xlsx.write(res).then(() => res.end());
}

function productsSheet(wb) {
  const ws = wb.addWorksheet('Products');
  ws.columns = COLUMNS;
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  return ws;
}

router.get(
  '/export',
  asyncHandler(async (_req, res) => {
    const products = await Product.find().populate('category', 'name').sort('name').lean();
    const wb = new ExcelJS.Workbook();
    const ws = productsSheet(wb);
    for (const p of products)
      ws.addRow({
        name: p.name, description: p.description, price: p.price, stock: p.stock, category: p.category?.name || '',
        brand: p.brand || '', mrp: p.mrp || '', colors: (p.colors || []).join(', '), rating: p.rating || '', ratingCount: p.ratingCount || '',
        attributes: attributesText(p.attributes), image: p.image, active: p.active ? 'Yes' : 'No',
      });
    await sendWorkbook(res, wb, 'products.xlsx');
  })
);

router.get(
  '/template',
  asyncHandler(async (_req, res) => {
    const wb = new ExcelJS.Workbook();
    const ws = productsSheet(wb);
    ws.addRow({ name: 'Cotton T-Shirt', description: 'Soft 100% cotton crew-neck tee.', price: 499, stock: 50, category: 'Fashion', brand: 'Example Brand', mrp: 999, colors: 'Blue, White', rating: 4.2, ratingCount: 120, attributes: 'Fabric: Cotton; Fit: Regular; Sleeve: Short', image: '', active: 'Yes' });
    ws.addRow({ name: 'Green Tea (100 bags)', description: 'Refreshing everyday green tea.', price: 249, stock: 60, category: 'Groceries', image: 'https://example.com/green-tea.jpg', active: 'Yes' });
    const help = wb.addWorksheet('How to fill this in');
    help.getColumn(1).width = 110;
    [
      'One product per row on the "Products" sheet. Keep the header row. Delete the two example rows before you start.',
      'Name, Price and Category are required. Every other column is optional.',
      'Price is a number (0 or more). Stock is a whole number (0 or more, blank means 0).',
      'Category: a category that does not exist yet is created for you.',
      'Brand: the brand name (60 characters max). It becomes a filter in the shop.',
      'MRP: the price before discount (blank or 0 means no discount). It cannot be lower than Price; the "% OFF" is worked out for you.',
      'Colours: the colour variants separated by commas, e.g. Blue, White (10 at most).',
      'Rating: 0 to 5 with one decimal (blank or 0 means not rated). Rating count: how many ratings, a whole number.',
      'Attributes: details shown as filters in the shop, written as Name: value and separated by semicolons, e.g. Collar: Spread; Fabric: Cotton.',
      'Brand, colour and attribute spellings that already exist (any capitals) are reused, so "blue" is saved as "Blue".',
      'When you update an existing product, a column that is missing from the file is left as it is; a blank cell in a column that is there clears the value.',
      'Image URL: leave blank, or paste an http(s):// address (or a /uploads/... path from an earlier export).',
      'Active: Yes or No (blank means Yes). "No" hides the product from shoppers.',
      'A product whose name already exists (any capitals) is updated instead of added again.',
      `At most ${MAX_ROWS} rows per file. Rows with a problem are skipped and listed after the import; the rest are still saved.`,
    ].forEach((line) => help.addRow([line]));
    await sendWorkbook(res, wb, 'products-template.xlsx');
  })
);

const cellText = (cell) => str(cell?.text ?? (cell?.value == null ? '' : String(cell.value)));

function readBool(text, fallback) {
  if (text === '') return fallback;
  if (/^(yes|y|true|1)$/i.test(text)) return true;
  if (/^(no|n|false|0)$/i.test(text)) return false;
  throw new HttpError(400, 'Active must be Yes or No');
}

router.post(
  '/import',
  uploadSheet,
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Choose an Excel file (.xlsx) to import');
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(req.file.buffer);
    } catch {
      throw new HttpError(400, 'That file could not be read. Save it as a normal Excel workbook (.xlsx) and try again.');
    }
    const ws = wb.getWorksheet('Products') || wb.worksheets[0];
    if (!ws) throw new HttpError(400, 'The workbook has no sheets');

    // Find columns by header name, so extra or re-ordered columns are fine.
    const col = {};
    ws.getRow(1).eachCell((cell, n) => {
      const h = cellText(cell).toLowerCase();
      for (const c of COLUMNS) if (c.header.toLowerCase() === h) col[c.key] = n;
    });
    const missing = ['name', 'price', 'category'].filter((k) => !col[k]);
    if (missing.length) throw new HttpError(400, `The first row must have the headings Name, Price and Category (missing: ${missing.join(', ')}). Download the template to see the layout.`);
    if (ws.rowCount - 1 > MAX_ROWS) throw new HttpError(400, `Too many rows: the limit is ${MAX_ROWS} per file`);

    const categories = new Map((await Category.find().lean()).map((c) => [c.name.toLowerCase(), c]));
    let menuCount = await Category.countDocuments({ showInMenu: true });
    const canon = makeCanon(await loadVocabulary());
    const categoriesCreated = [];
    const result = { created: 0, updated: 0, failed: [], categoriesCreated };

    for (let r = 2; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const get = (k) => (col[k] ? cellText(row.getCell(col[k])) : '');
      if (COLUMNS.every((c) => get(c.key) === '')) continue; // blank row
      const name = get('name');
      try {
        if (!name) throw new HttpError(400, 'Name is missing');
        if (name.length > 150) throw new HttpError(400, 'Name is too long (150 characters max)');
        const price = Number(get('price'));
        if (get('price') === '' || !Number.isFinite(price) || price < 0) throw new HttpError(400, 'Price must be a number, 0 or more');
        const stockText = get('stock');
        const stock = stockText === '' ? 0 : Number(stockText);
        if (!Number.isInteger(stock) || stock < 0) throw new HttpError(400, 'Stock must be a whole number, 0 or more');
        const catName = get('category');
        if (!catName) throw new HttpError(400, 'Category is missing');
        if (catName.length > 60) throw new HttpError(400, 'Category name is too long (60 characters max)');
        const image = get('image');
        if (image && !/^https?:\/\//i.test(image) && !image.startsWith('/uploads/')) throw new HttpError(400, 'Image URL must start with http:// or https://');
        const description = get('description').slice(0, 3000);

        // The newer columns are all optional; a column that is not in the file at all is left untouched.
        const extra = {};
        if (col.brand) {
          if (get('brand').length > 60) throw new HttpError(400, 'Brand is too long (60 characters max)');
          extra.brand = canon.brand(get('brand'));
        }
        if (col.mrp) {
          extra.mrp = get('mrp') === '' ? 0 : Number(get('mrp'));
          if (!Number.isFinite(extra.mrp) || extra.mrp < 0) throw new HttpError(400, 'MRP must be a number, 0 or more');
        }
        if (col.colors) {
          const names = [...new Map(get('colors').split(',').map((c) => c.trim()).filter(Boolean).map((c) => [c.toLowerCase(), c])).values()];
          if (names.some((c) => c.length > 30)) throw new HttpError(400, 'A colour name is too long (30 characters max)');
          if (names.length > 10) throw new HttpError(400, 'At most 10 colours per product');
          extra.colors = names.map((c) => canon.color(c));
        }
        if (col.rating) {
          extra.rating = get('rating') === '' ? 0 : Number(get('rating'));
          if (!Number.isFinite(extra.rating) || extra.rating < 0 || extra.rating > 5) throw new HttpError(400, 'Rating must be a number from 0 to 5');
        }
        if (col.ratingCount) {
          extra.ratingCount = get('ratingCount') === '' ? 0 : Number(get('ratingCount'));
          if (!Number.isInteger(extra.ratingCount) || extra.ratingCount < 0) throw new HttpError(400, 'Rating count must be a whole number, 0 or more');
        }
        if (col.attributes) extra.attributes = canon.attributes(readAttributes(get('attributes')));

        let category = categories.get(catName.toLowerCase());
        const existing = await Product.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') });
        const mrpAfter = extra.mrp ?? existing?.mrp ?? 0;
        if (mrpAfter > 0 && mrpAfter < price) throw new HttpError(400, 'MRP cannot be lower than the price');
        const active = readBool(get('active'), existing ? existing.active : true);
        if (!category) {
          const inMenu = menuCount < MAX_MENU_CATEGORIES;
          category = await Category.create({ name: catName, showInMenu: inMenu });
          if (inMenu) menuCount += 1;
          categories.set(catName.toLowerCase(), category);
          categoriesCreated.push(catName);
        }

        if (existing) {
          // Image is only changed when the sheet has one, so an upload made in the admin is not wiped by a blank cell.
          existing.set({ name, description, price, stock, category: category._id, active, ...extra, ...(image && { image }) });
          await existing.save();
          result.updated += 1;
        } else {
          await Product.create({ name, description, price, stock, category: category._id, active, image, ...extra });
          result.created += 1;
        }
      } catch (err) {
        const message = err.name === 'ValidationError' ? Object.values(err.errors).map((e) => e.message).join(', ') : err.message;
        result.failed.push({ row: r, name, error: message });
      }
    }
    res.json(result);
  })
);

export default router;
