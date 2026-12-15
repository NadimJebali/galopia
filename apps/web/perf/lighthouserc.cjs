/**
 * Lighthouse CI settings for the performance budgets (perf/budgets.spec.ts): Lighthouse's mobile
 * preset (a mid-range phone over slow 4G), the median of three runs per page. The CPU slowdown is
 * set by the test for the machine measuring, so every machine emulates the same phone.
 */
const cookie = process.env.LHCI_COOKIE;
const slowdown = process.env.LHCI_CPU_SLOWDOWN;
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
        ...(slowdown && { throttling: { cpuSlowdownMultiplier: Number(slowdown) } }),
        // A signed-in page (the officials' gate) is measured with its session cookie.
        ...(cookie && { extraHeaders: { Cookie: cookie } }),
      },
    },
    assert: {
      assertions: {
        'largest-contentful-paint': atMost(2500),
        // A warning only: CI runners vary too much for it (150–660 ms for the same code, even
        // with the CPU calibrated). It is checked on a steady machine before each release.
        'total-blocking-time': ['warn', { maxNumericValue: 300, aggregationMethod: 'median' }],
        'cumulative-layout-shift': atMost(0.1),
        // Bytes as sent, so gzipped.
        'resource-summary:script:size': atMost(200 * 1024),
      },
    },
    upload: { target: 'filesystem', outputDir: './lighthouse-reports' },
  },
};
