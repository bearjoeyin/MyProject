import { readReport } from './reports.mjs';
import { products } from './model.mjs';

const sources = [
  ['Amazon', 'amazon.json'],
  ['TikTok Shop', 'tiktok.json'],
  ['Walmart', 'walmart.json'],
  ['eBay', 'ebay.json'],
];

export async function loadImportedSignals() {
  const reports = await Promise.all(sources.map(async ([market, file]) => {
    const url = new URL('./data/' + file, import.meta.url);
    try {
      return { signals: await readReport(url, market, products) };
    } catch (error) {
      console.error(file + ': ' + error.message);
      return { error: market + ' report could not be loaded. Check the local server log.' };
    }
  }));
  return {
    signals: reports.flatMap(report => report.signals ?? []),
    warnings: reports.flatMap(report => report.error ?? []),
  };
}
