// A bigger demo catalogue (about 130 products with brand, colours, MRP, rating and filter details) so the
// shop's filters, sort orders and paging have something to work on.
//   npm run seed -- --demo-catalog
// Safe to run again and again: a product whose name already exists is skipped, nothing of yours is ever
// changed or deleted, and every run produces exactly the same data (no real randomness).
// All brand names are invented for the demo. Pictures are small drawings (SVG) written into the uploads folder.
import fs from 'node:fs';
import path from 'node:path';
import { uploadDir } from './middleware/upload.js';
import { Category } from './models/Category.js';
import { Product } from './models/Product.js';
import { MAX_MENU_CATEGORIES } from './config/storeConfig.js';
import { escapeRegex } from './utils/http.js';

// ---------- repeatable "random" numbers (same sequence on every run) ----------
function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- colours ----------
const COLOURS = {
  Blue: '#3b6fd4', White: '#f7f7f4', Black: '#26272b', Green: '#3f9b5f', Grey: '#8d939c', 'Navy Blue': '#1f2f5c',
  Beige: '#dcc9a6', Red: '#d23f3f', Maroon: '#7a1f2e', Yellow: '#f0c93a', Pink: '#ee8fb1', Brown: '#7b5236',
};
const COLOUR_NAMES = Object.keys(COLOURS);

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (parts) => '#' + parts.map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => hex(rgb(a).map((n, i) => n + (rgb(b)[i] - n) * t));

// ---------- pictures: a soft background + a flat outline of the kind of product ----------
// Each shape gets the product colour (c), a darker shade (d) and a lighter shade (l). Plain shapes only: no
// text, no links and no scripts.
const SHAPES = {
  shirt: (c, d, l) => `<path d="M232 150 150 190 72 520l58 20 60-210v290h220V330l60 210 58-20-78-330-82-40-68 62z" fill="${c}" stroke="${d}" stroke-width="4" stroke-linejoin="round"/><path d="M232 150l68 62 68-62-22 86-46-24-46 24z" fill="${l}" stroke="${d}" stroke-width="4" stroke-linejoin="round"/><path d="M300 236v384" stroke="${d}" stroke-width="4"/><circle cx="300" cy="300" r="6" fill="${d}"/><circle cx="300" cy="380" r="6" fill="${d}"/><circle cx="300" cy="460" r="6" fill="${d}"/><circle cx="300" cy="540" r="6" fill="${d}"/>`,
  tshirt: (c, d, l) => `<path d="M222 170l-84 40-62 92 62 40 42-40v300h240V302l42 40 62-40-62-92-84-40q-78 52-156 0z" fill="${c}" stroke="${d}" stroke-width="4" stroke-linejoin="round"/><path d="M222 170q78 52 156 0" fill="none" stroke="${l}" stroke-width="12" stroke-linecap="round"/>`,
  kurta: (c, d, l) => `<path d="M236 118l-76 36-70 278 56 18 50-160-16 392h240l-16-392 50 160 56-18-70-278-76-36q-64 40-128 0z" fill="${c}" stroke="${d}" stroke-width="4" stroke-linejoin="round"/><path d="M300 142v170" stroke="${d}" stroke-width="4"/><path d="M236 118q64 40 128 0" fill="none" stroke="${l}" stroke-width="10" stroke-linecap="round"/><circle cx="300" cy="190" r="5" fill="${l}"/><circle cx="300" cy="235" r="5" fill="${l}"/><circle cx="300" cy="280" r="5" fill="${l}"/>`,
  jeans: (c, d, l) => `<path d="M190 130h220l32 530H330l-30-350-30 350H158z" fill="${c}" stroke="${d}" stroke-width="4" stroke-linejoin="round"/><path d="M188 172h224" stroke="${d}" stroke-width="4"/><path d="M300 172v138" stroke="${d}" stroke-width="4"/><path d="M212 196q10 44 56 46M388 196q-10 44-56 46" fill="none" stroke="${l}" stroke-width="4"/>`,
  shoe: (c, d, l) => `<path d="M92 478q-6-74 58-88l84-14q34-46 62-76l64 34q44 84 122 104 62 16 62 62v22H92z" fill="${c}" stroke="${d}" stroke-width="4" stroke-linejoin="round"/><path d="M82 522h470v26q0 14-14 14H96q-14 0-14-14z" fill="${l}" stroke="${d}" stroke-width="4" stroke-linejoin="round"/><path d="M262 352l48 26M290 322l48 26M236 384l48 26" stroke="${l}" stroke-width="8" stroke-linecap="round"/>`,
  dress: (c, d, l) => `<path d="M250 130l-22 74q32 56 22 108L148 642h304L350 312q-10-52 22-108l-22-74h-22q-28 56-56 0z" fill="${c}" stroke="${d}" stroke-width="4" stroke-linejoin="round"/><path d="M250 312h100" stroke="${l}" stroke-width="10" stroke-linecap="round"/>`,
  bag: (c, d, l) => `<path d="M250 176q0-66 50-66t50 66" fill="none" stroke="${d}" stroke-width="16" stroke-linecap="round"/><path d="M190 256q0-86 110-86t110 86v344q0 40-40 40H230q-40 0-40-40z" fill="${c}" stroke="${d}" stroke-width="4"/><rect x="226" y="420" width="148" height="150" rx="18" fill="${l}" stroke="${d}" stroke-width="4"/><path d="M226 300h148" stroke="${d}" stroke-width="6" stroke-linecap="round"/>`,
  headphones: (c, d, l) => `<path d="M150 430v-60a150 150 0 0 1 300 0v60" fill="none" stroke="${d}" stroke-width="30" stroke-linecap="round"/><rect x="104" y="400" width="92" height="160" rx="34" fill="${c}" stroke="${d}" stroke-width="4"/><rect x="404" y="400" width="92" height="160" rx="34" fill="${c}" stroke="${d}" stroke-width="4"/><rect x="126" y="436" width="20" height="88" rx="10" fill="${l}"/><rect x="454" y="436" width="20" height="88" rx="10" fill="${l}"/>`,
  phone: (c, d, l) => `<rect x="196" y="130" width="208" height="490" rx="30" fill="${c}" stroke="${d}" stroke-width="4"/><rect x="214" y="170" width="172" height="390" rx="10" fill="${l}"/><circle cx="300" cy="590" r="12" fill="${l}"/><rect x="274" y="146" width="52" height="8" rx="4" fill="${l}"/>`,
  speaker: (c, d, l) => `<rect x="186" y="150" width="228" height="450" rx="34" fill="${c}" stroke="${d}" stroke-width="4"/><circle cx="300" cy="270" r="46" fill="${l}" stroke="${d}" stroke-width="4"/><circle cx="300" cy="450" r="82" fill="${l}" stroke="${d}" stroke-width="4"/><circle cx="300" cy="450" r="30" fill="${c}" stroke="${d}" stroke-width="4"/>`,
  watch: (c, d, l) => `<rect x="252" y="110" width="96" height="530" rx="22" fill="${c}" stroke="${d}" stroke-width="4"/><rect x="204" y="278" width="192" height="194" rx="46" fill="${l}" stroke="${d}" stroke-width="6"/><path d="M300 326v52l34 22" fill="none" stroke="${d}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`,
  device: (c, d, l) => `<rect x="126" y="270" width="348" height="210" rx="26" fill="${c}" stroke="${d}" stroke-width="4"/><rect x="156" y="300" width="288" height="96" rx="12" fill="${l}"/><circle cx="176" cy="440" r="10" fill="${l}"/><circle cx="212" cy="440" r="10" fill="${l}"/><rect x="330" y="432" width="114" height="16" rx="8" fill="${l}"/>`,
  jar: (c, d, l) => `<rect x="216" y="176" width="168" height="56" rx="12" fill="${d}"/><path d="M204 240h192q36 20 36 64v280q0 40-40 40H208q-40 0-40-40V304q0-44 36-64z" fill="${c}" stroke="${d}" stroke-width="4"/><rect x="196" y="360" width="208" height="150" rx="14" fill="${l}" stroke="${d}" stroke-width="4"/><path d="M232 412h136M232 456h92" stroke="${d}" stroke-width="8" stroke-linecap="round"/>`,
  bottle: (c, d, l) => `<rect x="262" y="104" width="76" height="40" rx="8" fill="${d}"/><path d="M270 150h60v72q62 40 62 112v266q0 40-40 40H248q-40 0-40-40V334q0-72 62-112z" fill="${c}" stroke="${d}" stroke-width="4"/><rect x="226" y="380" width="148" height="150" rx="12" fill="${l}" stroke="${d}" stroke-width="4"/><path d="M252 430h96M252 474h60" stroke="${d}" stroke-width="8" stroke-linecap="round"/>`,
  sack: (c, d, l) => `<path d="M204 190h192l-16 54q62 62 62 180v176q0 40-40 40H198q-40 0-40-40V424q0-118 62-180z" fill="${c}" stroke="${d}" stroke-width="4" stroke-linejoin="round"/><path d="M220 244h160" stroke="${d}" stroke-width="8" stroke-linecap="round"/><rect x="214" y="370" width="172" height="160" rx="16" fill="${l}" stroke="${d}" stroke-width="4"/><path d="M246 426h108M246 474h68" stroke="${d}" stroke-width="8" stroke-linecap="round"/>`,
};

export function productSvg(shape, colourName) {
  const c = COLOURS[colourName] || '#8d939c';
  const pale = colourName === 'White';
  const d = pale ? '#c3c8d0' : mix(c, '#000000', 0.28);
  const l = pale ? '#e4e7ec' : mix(c, '#ffffff', 0.45);
  const tint = pale ? '#dfe5ee' : mix(c, '#ffffff', 0.8);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750" width="600" height="750">` +
    `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7f8fa"/><stop offset="1" stop-color="${tint}"/></linearGradient></defs>` +
    `<rect width="600" height="750" fill="url(#bg)"/><ellipse cx="300" cy="676" rx="190" ry="16" fill="#000000" opacity="0.07"/>` +
    (SHAPES[shape] || SHAPES.device)(c, d, l) +
    `</svg>\n`
  );
}

// ---------- the catalogue ----------
const FASHION_BRANDS = ['Zarvelo', 'Kovai Loom', 'Nilgiri Trail', 'Indivara', 'Rustam Lane', 'Varnika', 'Dhruva Denim', 'Oakbury', 'Strideon'];
const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

// name(a) builds the product name from the chosen details; `details` lists the choices for each filter detail.
const FASHION = [
  {
    kind: 'Shirt', shape: 'shirt', count: 20, mrp: [999, 3299], brands: ['Zarvelo', 'Kovai Loom', 'Indivara', 'Rustam Lane', 'Oakbury', 'Nilgiri Trail'],
    details: { Collar: ['Spread', 'Button-Down', 'Mandarin', 'Cutaway'], Fabric: ['Cotton', 'Linen', 'Cotton Blend', 'Oxford'], Fit: ['Slim', 'Regular', 'Relaxed'], Sleeve: ['Long', 'Short'], Pattern: ['Solid', 'Checked', 'Striped', 'Printed'], Occasion: ['Casual', 'Formal', 'Party'], Size: SIZES },
    name: (a) => `${a.Fit} Fit ${a.Pattern} ${a.Fabric} ${a.Occasion} Shirt`,
    text: (a) => `${a.Pattern} ${a.Occasion.toLowerCase()} shirt in ${a.Fabric.toLowerCase()} with a ${a.Collar.toLowerCase()} collar and ${a.Sleeve.toLowerCase()} sleeves. ${a.Fit} fit.`,
  },
  {
    kind: 'T-Shirt', shape: 'tshirt', count: 16, mrp: [499, 1799], brands: ['Zarvelo', 'Nilgiri Trail', 'Rustam Lane', 'Dhruva Denim', 'Oakbury'],
    details: { Collar: ['Round Neck', 'Polo', 'V-Neck', 'Henley'], Fabric: ['Cotton', 'Cotton Blend', 'Polyester'], Fit: ['Slim', 'Regular', 'Oversized'], Sleeve: ['Short', 'Long'], Pattern: ['Solid', 'Striped', 'Printed', 'Colourblocked'], Occasion: ['Casual', 'Sports'], Size: SIZES },
    name: (a) => `${a.Fit} Fit ${a.Pattern} ${a.Collar} T-Shirt`,
    text: (a) => `${a.Pattern} ${a.Collar.toLowerCase()} T-shirt in soft ${a.Fabric.toLowerCase()}, ${a.Sleeve.toLowerCase()} sleeves. ${a.Fit} fit for ${a.Occasion.toLowerCase()} wear.`,
  },
  {
    kind: 'Jeans', shape: 'jeans', count: 12, mrp: [1299, 3999], brands: ['Dhruva Denim', 'Zarvelo', 'Rustam Lane', 'Oakbury'],
    details: { Fabric: ['Denim', 'Stretch Denim'], Fit: ['Slim', 'Regular', 'Relaxed', 'Skinny'], Pattern: ['Solid', 'Faded', 'Distressed'], Occasion: ['Casual'], Size: ['30', '32', '34', '36'] },
    name: (a) => `${a.Fit} Fit ${a.Pattern} ${a.Fabric} Jeans`,
    text: (a) => `${a.Pattern} ${a.Fabric.toLowerCase()} jeans with five pockets and a zip fly. ${a.Fit} fit through the leg.`,
  },
  {
    kind: 'Kurta', shape: 'kurta', count: 12, mrp: [899, 3499], brands: ['Kovai Loom', 'Indivara', 'Varnika'],
    details: { Collar: ['Mandarin', 'Band'], Fabric: ['Cotton', 'Linen', 'Silk Blend', 'Khadi'], Fit: ['Regular', 'Relaxed'], Sleeve: ['Long', 'Three-Quarter'], Pattern: ['Solid', 'Printed', 'Embroidered', 'Striped'], Occasion: ['Festive', 'Casual', 'Party'], Size: SIZES },
    name: (a) => `${a.Pattern} ${a.Fabric} ${a.Occasion} Kurta`,
    text: (a) => `${a.Pattern} ${a.Fabric.toLowerCase()} kurta with a ${a.Collar.toLowerCase()} collar and ${a.Sleeve.toLowerCase()} sleeves. A ${a.Occasion.toLowerCase()} favourite.`,
  },
  {
    kind: 'Shoes', shape: 'shoe', count: 10, mrp: [1499, 5999], brands: ['Strideon', 'Nilgiri Trail', 'Oakbury'],
    details: { Fabric: ['Mesh', 'Leather', 'Canvas', 'Synthetic'], Pattern: ['Solid', 'Colourblocked'], Occasion: ['Casual', 'Sports', 'Formal'], Size: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10'] },
    name: (a) => `${a.Pattern} ${a.Fabric} ${{ Casual: 'Sneakers', Sports: 'Running Shoes', Formal: 'Derby Shoes' }[a.Occasion]}`,
    text: (a) => `${a.Fabric} upper with a cushioned footbed and a grippy sole. Made for ${a.Occasion.toLowerCase()} days.`,
  },
  {
    kind: 'Trousers', shape: 'jeans', count: 7, mrp: [1199, 3299], brands: ['Oakbury', 'Rustam Lane', 'Indivara', 'Zarvelo'],
    details: { Fabric: ['Cotton', 'Linen', 'Cotton Blend', 'Polyester'], Fit: ['Slim', 'Regular', 'Relaxed'], Pattern: ['Solid', 'Checked', 'Striped'], Occasion: ['Formal', 'Casual'], Size: ['30', '32', '34', '36'] },
    name: (a) => `${a.Fit} Fit ${a.Pattern} ${a.Fabric} ${a.Occasion} Trousers`,
    text: (a) => `${a.Pattern} ${a.Fabric.toLowerCase()} trousers with a flat front and side pockets. ${a.Fit} fit.`,
  },
  {
    kind: 'Dress', shape: 'dress', count: 7, mrp: [1299, 4499], brands: ['Varnika', 'Indivara', 'Kovai Loom'],
    details: { Fabric: ['Cotton', 'Linen', 'Georgette', 'Silk Blend'], Fit: ['Regular', 'Relaxed'], Sleeve: ['Sleeveless', 'Short', 'Three-Quarter'], Pattern: ['Solid', 'Printed', 'Embroidered'], Occasion: ['Casual', 'Party', 'Festive'], Size: SIZES },
    name: (a) => `${a.Pattern} ${a.Fabric} ${a.Occasion} A-Line Dress`,
    text: (a) => `${a.Pattern} A-line dress in ${a.Fabric.toLowerCase()}, ${a.Sleeve.toLowerCase()} sleeves. Easy to dress up or down.`,
  },
  {
    kind: 'Backpack', shape: 'bag', count: 6, mrp: [999, 3499], brands: ['Nilgiri Trail', 'Strideon', 'Oakbury'],
    details: { Fabric: ['Canvas', 'Polyester', 'Leather'], Pattern: ['Solid', 'Colourblocked'], Occasion: ['Casual', 'Travel'], Size: ['18 L', '25 L', '32 L'] },
    name: (a) => `${a.Pattern} ${a.Fabric} ${a.Size} ${a.Occasion === 'Travel' ? 'Travel' : 'Laptop'} Backpack`,
    text: (a) => `${a.Size} ${a.Fabric.toLowerCase()} backpack with a padded laptop sleeve and two side pockets.`,
  },
];

// [name, brand, picture shape, MRP, colours, Connectivity, Warranty, Type, description]
const ELECTRONICS = [
  ['True Wireless Earbuds with Charging Case', 'Sonikraft', 'headphones', 2999, ['Black', 'White'], 'Bluetooth', '1 Year', 'Earbuds', 'Pocket-size earbuds with 28 hours of total playtime and touch controls.'],
  ['Over-Ear Wireless Headphones', 'Sonikraft', 'headphones', 4999, ['Black', 'Blue'], 'Bluetooth', '1 Year', 'Headphones', 'Soft over-ear cushions, deep bass and 40 hours on one charge.'],
  ['Wired On-Ear Headphones', 'Klyro', 'headphones', 999, ['Red', 'Black', 'White'], 'Wired', '6 Months', 'Headphones', 'Lightweight on-ear headphones with a tangle-free cable and in-line mic.'],
  ['Gaming Headset with Mic', 'Voltara', 'headphones', 3499, ['Black', 'Red'], 'USB', '1 Year', 'Headphones', 'Surround sound headset with a flip-to-mute microphone.'],
  ['Neckband Bluetooth Earphones', 'Klyro', 'headphones', 1799, ['Blue', 'Black'], 'Bluetooth', '6 Months', 'Earbuds', 'Flexible neckband with magnetic buds and fast charging.'],
  ['5G Smartphone 8GB 128GB', 'Voltara', 'phone', 24999, ['Blue', 'Black', 'Green'], '5G', '1 Year', 'Smartphone', '6.6 inch display, 50 MP camera and a 5000 mAh battery.'],
  ['4G Smartphone 4GB 64GB', 'Klyro', 'phone', 10999, ['Grey', 'Blue'], '4G', '1 Year', 'Smartphone', 'Everyday phone with a big screen and a two-day battery.'],
  ['Dual SIM Keypad Phone', 'Klyro', 'phone', 1699, ['Black', 'Red'], '2G', '1 Year', 'Feature Phone', 'Simple keypad phone with a torch, FM radio and long standby.'],
  ['Fast Charger 33W with Cable', 'Voltara', 'device', 899, ['White'], 'USB-C', '6 Months', 'Charger', 'Compact wall charger that takes a phone to 50% in 20 minutes.'],
  ['Portable Bluetooth Speaker 10W', 'Sonikraft', 'speaker', 2499, ['Blue', 'Red', 'Black'], 'Bluetooth', '1 Year', 'Speaker', 'Splash-proof speaker with 12 hours of playtime.'],
  ['Party Speaker 40W with Mic', 'Voltara', 'speaker', 7999, ['Black'], 'Bluetooth', '1 Year', 'Speaker', 'Big sound, party lights and a wired karaoke microphone.'],
  ['Bookshelf Speaker Pair', 'Sonikraft', 'speaker', 5999, ['Brown', 'Black'], 'Wired', '2 Years', 'Speaker', 'Wooden cabinet speakers with a warm, room-filling sound.'],
  ['Smartwatch with AMOLED Display', 'Voltara', 'watch', 6999, ['Black', 'Pink', 'Blue'], 'Bluetooth', '1 Year', 'Smartwatch', 'Bright always-on display, calling from the wrist and 100 sports modes.'],
  ['Fitness Band with Heart Rate', 'Klyro', 'watch', 2499, ['Black', 'Green'], 'Bluetooth', '1 Year', 'Fitness Band', 'Tracks steps, sleep and heart rate for 14 days per charge.'],
  ['Kids Smartwatch with GPS', 'Klyro', 'watch', 3999, ['Pink', 'Yellow'], '4G', '6 Months', 'Smartwatch', 'Location sharing, an SOS button and school mode.'],
  ['Power Bank 10000 mAh', 'Voltara', 'device', 1499, ['White', 'Black'], 'USB-C', '1 Year', 'Power Bank', 'Slim power bank with 22.5 W fast charging and two outputs.'],
  ['Power Bank 20000 mAh', 'Voltara', 'device', 2499, ['Black'], 'USB-C', '1 Year', 'Power Bank', 'Charges a phone four times over; three devices at once.'],
  ['Wi-Fi Router Dual Band', 'Sonikraft', 'device', 2999, ['White'], 'Wi-Fi', '3 Years', 'Router', 'Dual band router with four antennas for a three-bedroom home.'],
  ['Wireless Keyboard and Mouse Set', 'Klyro', 'device', 1999, ['Black', 'Grey'], 'USB', '1 Year', 'Keyboard', 'Quiet full-size keyboard and mouse sharing one USB receiver.'],
  ['HD Webcam 1080p', 'Sonikraft', 'device', 2299, ['Black'], 'USB', '2 Years', 'Webcam', 'Sharp video calls with a built-in microphone and privacy cover.'],
];

// [name, brand, picture shape, MRP, pack colour, Weight, Diet, Type, description]
const GROCERIES = [
  ['Toor Dal 1kg', 'Thanjai Harvest', 'sack', 219, 'Yellow', '1 kg', 'Vegan', 'Dal', 'Unpolished toor dal that cooks soft and creamy.'],
  ['Moong Dal 500g', 'Thanjai Harvest', 'sack', 119, 'Yellow', '500 g', 'Vegan', 'Dal', 'Split yellow moong dal, cleaned and sorted.'],
  ['Whole Wheat Atta 5kg', 'Pasumai Pantry', 'sack', 329, 'Beige', '5 kg', 'Vegan', 'Flour', 'Stone-ground whole wheat flour for soft rotis.'],
  ['Sona Masoori Rice 5kg', 'Thanjai Harvest', 'sack', 499, 'White', '5 kg', 'Gluten Free', 'Rice', 'Light, aromatic everyday rice aged for 12 months.'],
  ['Idli Rice 2kg', 'Thanjai Harvest', 'sack', 189, 'White', '2 kg', 'Gluten Free', 'Rice', 'Short-grain parboiled rice for fluffy idlis and crisp dosas.'],
  ['Ragi Flour 1kg', 'Kurinji Naturals', 'sack', 129, 'Maroon', '1 kg', 'Gluten Free', 'Flour', 'Finely milled finger millet flour, rich in calcium.'],
  ['Cold Pressed Groundnut Oil 1L', 'Pasumai Pantry', 'bottle', 349, 'Yellow', '1 L', 'Vegan', 'Oil', 'Wood-pressed groundnut oil with a nutty aroma.'],
  ['Cold Pressed Sesame Oil 500ml', 'Pasumai Pantry', 'bottle', 289, 'Brown', '500 ml', 'Vegan', 'Oil', 'Traditional gingelly oil for tempering and pickles.'],
  ['Virgin Coconut Oil 500ml', 'Kurinji Naturals', 'bottle', 399, 'White', '500 ml', 'Vegan', 'Oil', 'Cold-pressed coconut oil for cooking and hair care.'],
  ['Cow Ghee 500ml', 'Pasumai Pantry', 'jar', 449, 'Yellow', '500 ml', 'Vegetarian', 'Ghee', 'Slow-cooked ghee with a grainy texture and rich aroma.'],
  ['Filter Coffee Powder 500g', 'Kurinji Naturals', 'jar', 399, 'Brown', '500 g', 'Vegan', 'Coffee', '80:20 coffee and chicory blend for a strong decoction.'],
  ['Masala Chai 250g', 'Kurinji Naturals', 'jar', 249, 'Red', '250 g', 'Vegan', 'Tea', 'Assam tea blended with cardamom, ginger and clove.'],
  ['Turmeric Powder 200g', 'Pasumai Pantry', 'jar', 99, 'Yellow', '200 g', 'Vegan', 'Spice', 'Bright, high-curcumin turmeric ground from Erode fingers.'],
  ['Red Chilli Powder 200g', 'Pasumai Pantry', 'jar', 119, 'Red', '200 g', 'Vegan', 'Spice', 'Medium-hot chilli powder with a deep red colour.'],
  ['Sambar Powder 200g', 'Thanjai Harvest', 'jar', 129, 'Maroon', '200 g', 'Vegan', 'Spice', 'A home-style roast of coriander, chilli and lentils.'],
  ['Jaggery Powder 1kg', 'Kurinji Naturals', 'sack', 159, 'Brown', '1 kg', 'Vegan', 'Sweetener', 'Chemical-free sugarcane jaggery, easy to spoon.'],
  ['Wild Forest Honey 500g', 'Kurinji Naturals', 'jar', 449, 'Yellow', '500 g', 'Vegetarian', 'Sweetener', 'Raw, unprocessed honey gathered from forest hives.'],
  ['Mango Pickle 300g', 'Thanjai Harvest', 'jar', 149, 'Green', '300 g', 'Vegan', 'Pickle', 'Tangy cut-mango pickle in sesame oil.'],
  ['Roasted Cashews 250g', 'Pasumai Pantry', 'jar', 399, 'Beige', '250 g', 'Vegan', 'Dry Fruit', 'Whole cashews, lightly salted and slow roasted.'],
  ['Millet Cookies 200g', 'Kurinji Naturals', 'sack', 149, 'Pink', '200 g', 'Vegetarian', 'Snack', 'Crunchy cookies baked with foxtail millet and jaggery.'],
];

// Percent off, handed out in turn so every discount step (10/20/30/40 and above) has plenty and some have none.
const DISCOUNTS = [0, 10, 25, 40, 55, 0, 15, 30, 45, 60, 5, 20, 35, 50, 70, 12, 33, 42, 65, 22];

const slugOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Builds the whole list (plain objects, no database). Same result every time.
export function buildDemoCatalog() {
  const random = makeRandom(20261224);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const out = [];
  const names = new Set();

  // price, MRP, rating and stock follow the position in the list (n), so the spread is even and repeatable
  const finish = (item) => {
    const n = out.length;
    const off = DISCOUNTS[n % DISCOUNTS.length];
    const price = off ? Math.max(1, Math.round((item.mrp * (100 - off)) / 100)) : item.mrp;
    const mrp = off ? item.mrp : n % 2 ? item.mrp : 0; // no discount: half have no MRP at all, half have MRP = price
    const rated = n % 17 !== 11; // a few products nobody has rated yet
    const rating = rated ? Math.round((3.2 + random() * 1.6) * 10) / 10 : 0;
    const ratingCount = rated ? Math.round(10 ** (1.3 + random() * 4.2)) : 0; // from about 20 to about 300,000
    const stock = n % 23 === 7 ? 0 : n % 19 === 3 ? 1 + (n % 5) : 8 + Math.floor(random() * 113); // a few sold out, a few nearly
    if (names.has(item.name.toLowerCase())) throw new Error(`Demo catalogue: duplicate name "${item.name}"`);
    names.add(item.name.toLowerCase());
    const slug = slugOf(item.name);
    out.push({
      category: item.category, name: item.name, description: item.description, brand: item.brand, colors: item.colors,
      price, mrp, rating, ratingCount, stock, attributes: item.attributes,
      shape: item.shape, file: `demo-cat-${slug}.svg`, image: `/uploads/demo-cat-${slug}.svg`,
    });
  };

  for (const group of FASHION) {
    for (let i = 0; i < group.count; i++) {
      const attributes = {};
      for (const [detail, choices] of Object.entries(group.details)) attributes[detail] = pick(choices);
      const first = pick(COLOUR_NAMES);
      const colors = [first];
      for (let extra = Math.floor(random() * 3); extra > 0; extra--) {
        const c = pick(COLOUR_NAMES);
        if (!colors.includes(c)) colors.push(c);
      }
      const brand = group.brands[i % group.brands.length];
      // two products can land on the same details: the colour (then the brand) keeps every name different
      let name = group.name(attributes);
      if (names.has(name.toLowerCase())) name = `${first} ${name}`;
      if (names.has(name.toLowerCase())) name = `${brand} ${name}`;
      const [low, high] = group.mrp;
      const mrp = Math.round((low + random() * (high - low)) / 100) * 100 - 1;
      finish({ category: 'Fashion', name, brand, colors, mrp, attributes, shape: group.shape, description: group.text(attributes) });
    }
  }
  for (const [name, brand, shape, mrp, colors, Connectivity, Warranty, Type, description] of ELECTRONICS)
    finish({ category: 'Electronics', name, brand, colors, mrp, shape, description, attributes: { Connectivity, Warranty, Type } });
  for (const [name, brand, shape, mrp, colour, Weight, Diet, Type, description] of GROCERIES)
    finish({ category: 'Groceries', name, brand, colors: [colour], mrp, shape, description, attributes: { Weight, Diet, Type } });
  return out;
}

async function findOrCreateCategory(name) {
  const found = await Category.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') });
  if (found) return found;
  // a new category goes into the top menu only while there is room
  const inMenu = (await Category.countDocuments({ showInMenu: true })) < MAX_MENU_CATEGORIES;
  return Category.create({ name, showInMenu: inMenu });
}

// Adds the catalogue products that are not there yet. Returns how many were added.
export async function seedDemoCatalog() {
  const items = buildDemoCatalog();
  const existing = new Map((await Product.find().select('name image').lean()).map((p) => [p.name.toLowerCase(), p]));
  const categories = new Map();
  for (const name of new Set(items.map((p) => p.category))) categories.set(name, await findOrCreateCategory(name));

  fs.mkdirSync(uploadDir, { recursive: true });
  let added = 0;
  for (const item of items) {
    const { category, shape, file, ...fields } = item;
    const target = path.join(uploadDir, file);
    const already = existing.get(item.name.toLowerCase());
    if (already) {
      // never touch the product; only put its drawing back if the uploads folder lost it
      if (already.image === item.image && !fs.existsSync(target)) fs.writeFileSync(target, productSvg(shape, item.colors[0]));
      continue;
    }
    fs.writeFileSync(target, productSvg(shape, item.colors[0]));
    await Product.create({ ...fields, category: categories.get(category)._id }); // create() also works out the discount
    added += 1;
  }
  console.log(`Demo catalogue: ${added} products added, ${items.length - added} already there`);
  return added;
}

// The 8 original sample products get a brand, colours, MRP, rating and filter details too, but only while
// their brand is still empty - so anything you have filled in yourself is left alone.
const ORIGINALS = {
  'Basmati Rice 5kg': { brand: 'Thanjai Harvest', colors: ['White'], mrp: 649, rating: 4.4, ratingCount: 18230, attributes: { Weight: '5 kg', Diet: 'Gluten Free', Type: 'Rice' } },
  'Olive Oil 1L': { brand: 'Pasumai Pantry', colors: ['Green'], mrp: 1199, rating: 4.2, ratingCount: 2140, attributes: { Weight: '1 L', Diet: 'Vegan', Type: 'Oil' } },
  'Green Tea (100 bags)': { brand: 'Kurinji Naturals', colors: ['Green'], mrp: 299, rating: 4.1, ratingCount: 9675, attributes: { Weight: '200 g', Diet: 'Vegan', Type: 'Tea' } },
  'Wireless Mouse': { brand: 'Klyro', colors: ['Black', 'Grey'], mrp: 1299, rating: 4.3, ratingCount: 51600, attributes: { Connectivity: 'USB', Warranty: '1 Year', Type: 'Mouse' } },
  'USB-C Cable 1m': { brand: 'Voltara', colors: ['White', 'Black'], mrp: 499, rating: 4.0, ratingCount: 120450, attributes: { Connectivity: 'USB-C', Warranty: '6 Months', Type: 'Cable' } },
  'Bluetooth Speaker': { brand: 'Sonikraft', colors: ['Black', 'Blue'], mrp: 3499, rating: 4.5, ratingCount: 7320, attributes: { Connectivity: 'Bluetooth', Warranty: '1 Year', Type: 'Speaker' } },
  'Cotton T-Shirt': { brand: 'Zarvelo', colors: ['White', 'Black', 'Navy Blue'], mrp: 999, rating: 4.2, ratingCount: 33410, attributes: { Collar: 'Round Neck', Fabric: 'Cotton', Fit: 'Regular', Sleeve: 'Short', Pattern: 'Solid', Occasion: 'Casual', Size: 'M' } },
  'Canvas Backpack': { brand: 'Nilgiri Trail', colors: ['Beige', 'Green'], mrp: 2199, rating: 4.4, ratingCount: 1890, attributes: { Fabric: 'Canvas', Pattern: 'Solid', Occasion: 'Casual', Size: '25 L' } },
};

export async function backfillOriginalDemoProducts() {
  let n = 0;
  const products = await Product.find({ name: { $in: Object.keys(ORIGINALS) }, brand: { $in: ['', null] } });
  for (const product of products) {
    const extra = ORIGINALS[product.name];
    const own = Object.fromEntries(product.attributes || []);
    product.set({
      brand: extra.brand,
      ...(product.colors?.length ? {} : { colors: extra.colors }),
      ...(!product.mrp && extra.mrp >= product.price ? { mrp: extra.mrp } : {}), // skipped if you raised the price above it
      ...(product.rating ? {} : { rating: extra.rating, ratingCount: extra.ratingCount }),
      attributes: { ...extra.attributes, ...own }, // details you typed yourself win
    });
    await product.save(); // save() also works out the discount
    n += 1;
  }
  console.log(`Brand, colours and filter details added to ${n} of the original sample products`);
  return n;
}
