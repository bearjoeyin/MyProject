# TradeScope

Run `node server.mjs` from this folder with Node.js 18 or newer. Open http://127.0.0.1:4173. Use Ctrl+C to stop the server.

The Opportunity Finder shows one row per product and marketplace. Open a product to compare its marketplace signals, review its unit economics, and see fictional supplier candidates. 1688 links are keyword searches for manual research.

Each module under `sources/` exports an async `loadSignals()` that returns normalized sample rows with a product key, marketplace, metric, percentage change, date, and estimated competition. The registry is in `model.mjs`. When adding an authorized feed, supply provenance and confidence metadata, handle source failures, and keep credentials on a server. Update marketplace fee assumptions and filters for any new marketplace.
The Finder shows 20 signals per page by default. Enter a positive whole number in Rows per page to change it. Export Excel downloads all signals matching the current filters, across all pages, with sample provenance and confidence labels.


## Import authorized marketplace observations

Restart the server and open **Imported reports**. Create a local data folder next to server.mjs and add any of amazon.json, tiktok.json, walmart.json, or ebay.json. Keep these reports private. Refresh the Finder after editing a report. Each file contains a JSON array of normalized observations from a report you have permission to use. Raw marketplace downloads need to be mapped into this format first.

Example format (illustrative counts only):

    [
      {"product":"lick","seriesId":"listing-123","source":"Item performance report","scope":"Seller listing","metric":"Page views","start":"2026-11-09","end":"2026-11-15","value":100},
      {"product":"lick","seriesId":"listing-123","source":"Item performance report","scope":"Seller listing","metric":"Page views","start":"2026-11-16","end":"2026-11-22","value":125}
    ]

Use a stable seriesId per listing, query, or cohort. Product keys for the starter catalog are lick, organizer, puzzle, tug, and treats. Add new product mappings in model.mjs. Choose a scope of Seller listing, Brand query, or Market-wide that matches the report's actual coverage. Use one nonnegative integer count for each complete period. Dates are inclusive and must be before the current UTC date. For daily exports, use the same start and end date for each row or aggregate to weekly counts before importing. Exclude incomplete periods and preserve consistent filters and date boundaries for each series.

The backend compares the latest two adjacent periods of equal length in each series. Percentage change is (latest count minus prior count) divided by prior count. A zero or missing baseline leaves the change unavailable. Overlapping periods are rejected. A malformed file is reported separately so other sources can still load.

Reports are manually imported. No marketplace accounts are connected. Marketplace competition remains unavailable for imported data, and unit economics and supplier information use the original sample assumptions. eBay margin is unavailable until a fee assumption is supplied.
