// The words already used in the catalogue: brands, colours, and "filter detail" names and values
// (Collar: Spread ...). Used for the admin form's suggestions and to keep one spelling per word, so the
// shop's filters never split into "blue" and "Blue".
import { Product } from '../models/Product.js';

const byName = (a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }) || (a < b ? -1 : a > b ? 1 : 0);

// A filter-detail name is used as a key inside MongoDB ("attributes.<name>"), so it may not contain
// "." or "$" (or be empty / very long).
export const isAttrName = (name) => typeof name === 'string' && /^[^$.\0]{1,40}$/.test(name) && name.trim() !== '';

// { brands: [...], colors: [...], attributes: [{ name, values: [...] }] }, all sorted alphabetically.
// `match` narrows the products looked at (e.g. everything except the product being edited).
export async function loadVocabulary(match = {}) {
  const [brands, colors, pairs] = await Promise.all([
    Product.distinct('brand', match),
    Product.distinct('colors', match),
    Product.aggregate([
      { $match: match },
      { $project: { a: { $objectToArray: { $ifNull: ['$attributes', {}] } } } },
      { $unwind: '$a' },
      { $group: { _id: { k: '$a.k', v: '$a.v' } } },
    ]),
  ]);
  const attrs = new Map();
  for (const { _id } of pairs) {
    if (typeof _id.k !== 'string' || typeof _id.v !== 'string' || !_id.v) continue;
    if (!attrs.has(_id.k)) attrs.set(_id.k, []);
    attrs.get(_id.k).push(_id.v);
  }
  return {
    brands: brands.filter((b) => typeof b === 'string' && b).sort(byName),
    colors: colors.filter((c) => typeof c === 'string' && c).sort(byName),
    attributes: [...attrs.keys()].sort(byName).map((name) => ({ name, values: attrs.get(name).sort(byName) })),
  };
}

// Remembers one spelling per word (ignoring capitals). canon.brand('roadster') gives back 'Roadster' when
// that is how it is already written; a new word is kept as typed and remembered for the next call.
export function makeCanon(vocab) {
  const index = (words) => {
    const map = new Map();
    for (const w of words) if (!map.has(w.toLowerCase())) map.set(w.toLowerCase(), w);
    return map;
  };
  const reuse = (map, word) => {
    const key = word.toLowerCase();
    if (!map.has(key)) map.set(key, word);
    return map.get(key);
  };
  const brands = index(vocab.brands);
  const colors = index(vocab.colors);
  const names = index(vocab.attributes.map((a) => a.name));
  const values = new Map(); // lower-case attribute name -> Map of its values
  for (const a of vocab.attributes) {
    const key = a.name.toLowerCase();
    const merged = values.get(key) || new Map();
    for (const [k, v] of index(a.values)) if (!merged.has(k)) merged.set(k, v);
    values.set(key, merged);
  }
  return {
    brand: (word) => (word ? reuse(brands, word) : ''),
    color: (word) => reuse(colors, word),
    attrName: (word) => reuse(names, word),
    attrValue: (name, word) => {
      const key = name.toLowerCase();
      if (!values.has(key)) values.set(key, new Map());
      return reuse(values.get(key), word);
    },
    // { Collar: 'spread' } -> { Collar: 'Spread' } using the known spellings
    attributes(obj) {
      const out = {};
      for (const [k, v] of Object.entries(obj)) {
        const name = this.attrName(k);
        out[name] = this.attrValue(name, v);
      }
      return out;
    },
  };
}
