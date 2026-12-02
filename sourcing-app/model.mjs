import * as amazon from './sources/amazon.mjs';
import * as tiktok from './sources/tiktok.mjs';
import * as walmart from './sources/walmart.mjs';

export const adapters = [amazon, tiktok, walmart];
export const products = {
  lick: { name: 'Silicone lick mat', category: 'Pet products', query: '宠物舔食垫', weight: 155, size: '20 × 20 × 2 cm', easy: true, food: false, cost: 1.55, sell: 12.99, glyph: '▧' },
  organizer: { name: 'Collapsible pet toy basket', category: 'Pet products', query: '宠物玩具收纳篮', weight: 390, size: '28 × 24 × 5 cm', easy: true, food: false, cost: 3.20, sell: 19.99, glyph: '▤' },
  puzzle: { name: 'Wooden shape puzzle', category: 'Toys', query: '木质形状拼图', weight: 530, size: '28 × 22 × 5 cm', easy: false, food: false, cost: 3.75, sell: 17.99, glyph: '◇' },
  tug: { name: 'Cotton rope tug toy', category: 'Pet products', query: '宠物棉绳拉扯玩具', weight: 180, size: '22 × 8 × 5 cm', easy: true, food: false, cost: 1.20, sell: 10.99, glyph: '∞' },
  treats: { name: 'Training treat pouch of bites', category: 'Pet products', query: '宠物训练零食', weight: 90, size: '16 × 12 × 4 cm', easy: false, food: true, cost: 1.05, sell: 8.99, glyph: '▱' },
};
const marketplaceFees = { Amazon: .15, 'TikTok Shop': .10, Walmart: .14 };

export function estimate(product, market) {
  const unitCost = product.cost;
  const freight = Math.max(product.weight / 1000, product.volumeWeight ?? 0) * 5;
  const duty = unitCost * .08;
  const handling = .35;
  const landed = unitCost + freight + duty + handling;
  const feeRate = marketplaceFees[market];
  const fee = product.sell * feeRate;
  const fulfillment = 3.50;
  const profit = product.sell - landed - fee - fulfillment;
  return { unitCost, freight, duty, handling, landed, feeRate, fee, fulfillment, profit, margin: profit / product.sell };
}

export function shippingEstimate(product) {
  const dimensions = product.size.split(' × ').map(part => Number.parseFloat(part));
  return { ...product, volumeWeight: dimensions.reduce((volume, cm) => volume * cm, 1) / 5000 };
}

export function candidates(product) {
  return [
    { name: 'Sample candidate A', price: product.cost, moq: 100, reviews: '4.7 / 5 · 24 sample reviews' },
    { name: 'Sample candidate B', price: product.cost + .45, moq: 50, reviews: 'No sample reviews available' },
  ].map(candidate => ({
    ...candidate,
    url: 'https://s.1688.com/selloffer/offer_search.htm?keywords=' + encodeURIComponent(product.query),
  }));
}
