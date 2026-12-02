import { signalsWorkbook } from './xlsx.mjs';
import { adapters, candidates, estimate, products, shippingEstimate } from './model.mjs';

const imported = new URLSearchParams(location.search).get('data') === 'imported';
const sampleSignals = async () => (await Promise.all(adapters.map(adapter => adapter.loadSignals()))).flat();
let report = { signals: [], warnings: [] };
if (imported) {
  try {
    const response = await fetch('/api/signals');
    if (!response.ok) throw new Error('Report request failed.');
    report = await response.json();
  } catch {
    report.warnings.push('The local report backend is unavailable.');
  }
  document.querySelector('#data-mode').textContent = 'Imported reports';
  document.querySelector('#data-notice').textContent = [
    'Trends are calculated from imported observations. Coverage varies by report. Cost and supplier figures remain sample assumptions.',
    ...report.warnings,
    ...(report.signals.length ? [] : ['No report observations loaded. See the README for the import format.']),
  ].join(' ');
  document.querySelector('#trend-note').textContent = 'Trends compare the latest two adjacent periods of equal length. Percent change is unavailable when the prior period is missing or zero.';
}
const signals = imported ? report.signals : await sampleSignals();
const form = document.querySelector('#filters');
const rows = document.querySelector('#rows');
const finder = document.querySelector('#finder');
const detail = document.querySelector('#detail');
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const money = value => Number.isFinite(value) ? usd.format(value) : 'Unavailable';
const percent = value => Number.isFinite(value) ? (value * 100).toFixed(1) + '%' : 'Unavailable';
const trend = value => value == null ? 'Unavailable' : (value > 0 ? '+' : '') + Number(value.toFixed(1)) + '%';
const html = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const source = signal => signal.source ? signal.source + ' · ' + signal.scope : 'Sample fixture';
const signalHash = signal => '#' + signal.product + '/' + encodeURIComponent(signal.market)
  + (signal.seriesId ? '/' + signals.indexOf(signal) : '');
const marginText = totals => Number.isFinite(totals.margin) ? percent(totals.margin) : 'Unavailable';
const signedClass = value => value == null || !Number.isFinite(value) ? '' : value < 0 ? 'negative' : 'positive';
const opportunity = (product, market) => estimate(shippingEstimate(product), market);

const pageSizeInput = document.querySelector('#page-size');
const pageSizeError = document.querySelector('#page-size-error');
let pageSize = 20;
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const exportButton = document.querySelector('#export');
let matches = [];
let page = 1;

function filterRows() {
  page = 1;
  const filters = new FormData(form);
  const query = filters.get('query').trim().toLowerCase();
  const weight = filters.get('weight');
  const margin = filters.get('margin');
  matches = signals.filter(signal => {
    const product = products[signal.product];
    return product.name.toLowerCase().includes(query)
      && (!filters.get('category') || product.category === filters.get('category'))
      && (!filters.get('market') || signal.market === filters.get('market'))
      && (!filters.has('nonfood') || !product.food)
      && (!filters.has('easy') || product.easy)
      && (weight === '' || product.weight <= Number(weight))
      && (margin === '' || opportunity(product, signal.market).margin * 100 >= Number(margin));
  });
  renderRows();
}

function renderRows() {
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  previous.disabled = page === 1;
  next.disabled = page === pageCount;
  exportButton.disabled = matches.length === 0;
  document.querySelector('#pagination').hidden = matches.length === 0;
  const start = (page - 1) * pageSize;
  const end = Math.min(start + pageSize, matches.length);
  document.querySelector('#page').textContent = `${start + 1}–${end} of ${matches.length} · Page ${page} of ${pageCount}`;
  document.querySelector('#count').textContent = matches.length + (matches.length === 1 ? ' signal' : ' signals');
  rows.innerHTML = matches.slice(start, end).map(signal => {
    const product = products[signal.product];
    const totals = opportunity(product, signal.market);
    return `<tr><td><a class="product" href="${signalHash(signal)}">${product.name}</a><small>${product.category}</small></td>
      <td>${signal.market}</td><td class="${signedClass(signal.change)}">${trend(signal.change)}</td>
      <td>${html(signal.metric)}<small>${html(source(signal))} · ${signal.date}</small></td>
      <td>${html(signal.competition ?? "Unavailable")}</td><td>${product.weight} g · ${product.easy ? 'Easy' : 'Special handling'}<small>${product.size}</small></td>
      <td>${money(totals.landed)}</td><td class="${signedClass(totals.margin)}">${marginText(totals)}</td><td><span class="badge">${html(signal.confidence ?? "Unverified")}</span></td></tr>`;
  }).join('') || '<tr><td colspan="9">No signals match these filters.</td></tr>';
}

function renderDetail() {
  const signal = signals.find(entry => location.hash === signalHash(entry));
  finder.hidden = Boolean(signal);
  detail.hidden = !signal;
  if (!signal) {
    document.title = 'TradeScope | Opportunity Finder';
    return;
  }
  const product = products[signal.product];
  const packed = shippingEstimate(product);
  const totals = opportunity(product, signal.market);
  document.title = product.name + ' | TradeScope';
  detail.innerHTML = `
    <a class="back" href="#">Back to Opportunity Finder</a>
    <div class="intro"><h1 tabindex="-1">${product.name}</h1><p>${product.category} · ${signal.market} · ${product.weight} g · ${product.size}</p></div>
    <p class="notice">${imported ? 'Marketplace observations come from imported reports. Costs and supplier candidates use sample assumptions.' : 'Illustrative market signals, cost assumptions and supplier candidates. All are unverified.'}</p>
    <div class="detail-grid">
      <article class="card"><h2>Unit economics</h2>
        <dl>${[
          ['Selling price', money(product.sell)],
          ['Product cost', money(totals.unitCost)],
          ['Inbound freight · $5/kg of chargeable weight', money(totals.freight)],
          ['Illustrative duty · 8% of product cost', money(totals.duty)],
          ['Inbound handling', money(totals.handling)],
          ['Estimated landed cost', money(totals.landed)],
          [Number.isFinite(totals.feeRate) ? 'Marketplace fee · ' + percent(totals.feeRate) + ' of sale price' : 'Marketplace fee · assumption needed', money(totals.fee)],
          ['Outbound fulfillment', money(totals.fulfillment)],
          ['Estimated contribution per sale', money(totals.profit)],
          ['Estimated contribution margin', percent(totals.margin)],
        ].map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
        <p class="footnote">Chargeable weight is the greater of packed weight and volume weight (${packed.volumeWeight.toFixed(3)} kg at cm³ ÷ 5,000). Landed cost includes product, inbound freight, duty and handling. Margin divides contribution by sale price. Advertising, returns, taxes and overhead are excluded.</p>
      </article>
      <article class="card"><h2>Demand signals by marketplace</h2><ul class="comparison">${signals.filter(entry => entry.product === signal.product).map(entry =>
        `<li><a href="${signalHash(entry)}">${entry.market}</a> <strong class="${signedClass(entry.change)}">${trend(entry.change)}</strong><small>${html(entry.metric)} · ${html(source(entry))} · ${entry.date}${entry.current ? `<br>Current: ${entry.current.value} (${entry.current.start} to ${entry.current.end})${entry.prior ? `<br>Prior: ${entry.prior.value} (${entry.prior.start} to ${entry.prior.end})` : ""}` : ""}</small></li>`
      ).join('')}</ul><p class="footnote">${imported ? "Period-over-period changes compare the same report series. Coverage and metric definitions vary." : "Sample change over 7 days versus the prior 7 days. Each marketplace metric measures a different behavior."}</p></article>
    </div>
    <article class="card suppliers"><h2>1688 supplier candidates</h2><p>Each row is fictional. The product links open keyword searches on 1688.</p>
    <div class="table-wrap" tabindex="0" aria-label="Sample supplier candidates"><table><thead><tr><th>Candidate</th><th>Product link</th><th>Sample unit price</th><th>MOQ</th><th>Sample reviews</th></tr></thead><tbody>
    ${candidates(product).map(item => `<tr><td>${item.name}</td><td><a href="${item.url}" target="_blank" rel="noopener noreferrer">Search this product on 1688</a></td><td>${money(item.price)}</td><td>${item.moq} units</td><td>${item.reviews}</td></tr>`).join('')}
    </tbody></table></div>
    <h3>Questions to verify with a supplier</h3><ul>
      <li>What are the MOQ and quoted price at each order tier, including packaging?</li>
      <li>Can you confirm packed dimensions, gross carton weight, lead time and shipping terms?</li>
      <li>Can you send a sample, confirm materials and provide product-specific test reports for the intended US sale?</li>
      <li>Can you confirm business registration and share evidence of past orders or buyer references?</li>
    </ul></article>`;
  detail.querySelector('h1').focus();
}

function exportRows() {
  const headers = ['Product', 'Category', 'Marketplace', 'Trend change (%)', 'Signal metric', 'Signal source',
    'Signal date', 'Est. competition', 'Packed weight (g)', 'Shipping ease', 'Packed dimensions',
    'Est. landed cost (USD)', 'Est. margin (%)', 'Data confidence'];
  const values = matches.map(signal => {
    const product = products[signal.product];
    const totals = opportunity(product, signal.market);
    return [product.name, product.category, signal.market, signal.change == null ? 'Unavailable' : Number(signal.change.toFixed(1)), signal.metric, source(signal),
      signal.date, signal.competition ?? 'Unavailable', product.weight, product.easy ? 'Easy' : 'Special handling',
      product.size, Number(totals.landed.toFixed(2)), Number.isFinite(totals.margin) ? Number((totals.margin * 100).toFixed(1)) : 'Unavailable', signal.confidence ?? 'Unverified'];
  });
  const url = URL.createObjectURL(signalsWorkbook([headers, ...values], imported ? 'Imported signals' : 'Sample signals'));
  const link = document.createElement('a');
  link.href = url;
  link.download = imported ? 'tradescope-imported-signals.xlsx' : 'tradescope-sample-signals.xlsx';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

pageSizeInput.addEventListener('input', () => {
  const value = pageSizeInput.valueAsNumber;
  const valid = Number.isSafeInteger(value) && value > 0;
  pageSizeInput.setAttribute('aria-invalid', String(!valid));
  pageSizeError.textContent = valid ? '' : 'Enter a positive whole number.';
  if (valid && value !== pageSize) {
    pageSize = value;
    page = 1;
    renderRows();
  }
});

previous.addEventListener('click', () => { page--; renderRows(); });
next.addEventListener('click', () => { page++; renderRows(); });
exportButton.addEventListener('click', exportRows);
form.addEventListener('input', filterRows);
form.addEventListener('reset', () => requestAnimationFrame(filterRows));
window.addEventListener('hashchange', renderDetail);
filterRows();
renderDetail();
