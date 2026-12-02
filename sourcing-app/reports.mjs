import { readFile } from 'node:fs/promises';

const day = 86_400_000;
const textField = value => typeof value === 'string' && value.trim().length > 0;
const dateValue = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time : NaN;
};

export async function readReport(file, market, catalog) {
  const data = await readFile(file, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (data === null) return [];
  const rows = JSON.parse(data.replace(/^\uFEFF/, ''));
  if (!Array.isArray(rows)) throw new Error('Expected an array of observations.');
  const groups = new Map();
  for (const [index, row] of rows.entries()) {
    const { product, seriesId, source, scope, metric, start, end, value } = row ?? {};
    const first = dateValue(start);
    const last = dateValue(end);
    if (!Object.hasOwn(catalog, product) || ![seriesId, source, metric].every(textField)
      || !['Seller listing', 'Brand query', 'Market-wide'].includes(scope)
      || !Number.isFinite(first) || !Number.isFinite(last) || first > last
      || last >= Math.floor(Date.now() / day) * day || !Number.isSafeInteger(value) || value < 0) {
      throw new Error('Invalid observation at row ' + (index + 1) + '.');
    }
    const key = JSON.stringify([product, seriesId, source, scope, metric]);
    const series = groups.get(key) ?? [];
    series.push({ product, seriesId, source, scope, metric, start, end, value, first, last });
    groups.set(key, series);
  }
  return [...groups.values()].map(series => {
    series.sort((a, b) => a.first - b.first);
    if (series.some((row, index) => index > 0 && row.first <= series[index - 1].last)) {
      throw new Error('Overlapping or duplicate periods in a series.');
    }
    const current = series.at(-1);
    const prior = series.at(-2);
    const comparable = prior && prior.last + day === current.first
      && prior.last - prior.first === current.last - current.first;
    return {
      product: current.product, market, metric: current.metric, source: current.source,
      scope: current.scope, seriesId: current.seriesId, date: current.end,
      competition: null, confidence: 'Imported · unverified',
      current: { start: current.start, end: current.end, value: current.value },
      prior: comparable ? { start: prior.start, end: prior.end, value: prior.value } : null,
      change: comparable && prior.value > 0 ? (current.value - prior.value) / prior.value * 100 : null,
    };
  });
}
