/**
 * Lighthouse CI settings for the performance budgets (perf/budgets.spec.ts): Lighthouse's mobile
 * preset (a mid-range phone over slow 4G, 4× slower CPU), the median of three runs per page.
 */
const cookie = process.env.LHCI_COOKIE;
const atMost = (maxNumericValue) => ['error', { maxNumericValue, aggregationMethod: 'median' }];

module.exports = {
  ci: {
    collect: {
      numberOfRuns: 3,
      settings: {
        onlyCategories: ['performance'],
        // The network and CPU are slowed for real. Lighthouse's default only estimates it, and
        // the estimate charges a page's streamed heading for every script that loaded before it.
        throttlingMethod: 'devtools',
        chromeFlags: '--headless=new --no-sandbox',
        // A signed-in page (the officials' gate) is measured with its session cookie.
        ...(cookie && { extraHeaders: { Cookie: cookie } }),
      },
    },
    assert: {
      assertions: {
        'largest-contentful-paint': atMost(2500),
        'total-blocking-time': atMost(300),
        'cumulative-layout-shift': atMost(0.1),
        // Bytes as sent, so gzipped.
        'resource-summary:script:size': atMost(200 * 1024),
      },
    },
    upload: { target: 'filesystem', outputDir: './lighthouse-reports' },
  },
};
