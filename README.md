# ReAL

A responsive precious-metals and market dashboard. The default metal display is INR per gram; the page also includes selectable currencies and weight units, a USD currency converter, a weight converter, and a stock watchlist.

## Run locally

Open `index.html` in a browser or serve this folder with any static web server. The site has no build step.

## Live data sources

- **Metals:** Gold API (`api.gold-api.com`) USD spot prices for XAU, XAG, and XPT. The dashboard polls approximately once per minute; actual update cadence and availability depend on the source.
- **Foreign exchange:** Frankfurter API daily reference rates. These are not tick-by-tick FX prices.
- **Stocks:** Twelve Data quotes. Add a free API key in the Stock market section to connect. The browser requests quotes for each watchlist symbol approximately every 10 minutes to help stay within a free-plan quota. Quote timing, coverage, delays, and quota depend on the provider and exchange.

The stock API key is kept in session storage for the current browser session and sent to Twelve Data from the browser. Do not enter a key that must remain secret. For a public production deployment, use a small server-side proxy and follow each provider's licensing and display requirements.

Market data is provided for informational use only, not as investment advice. Free plans and third-party endpoints may change without notice.
