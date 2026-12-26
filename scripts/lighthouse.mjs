#!/usr/bin/env node
/**
 * Runs Lighthouse against the production build and fails on regressions.
 *
 * Start a server on the production build first (`npm run preview`), then:
 *
 *   node scripts/lighthouse.mjs                  # audits the pages below
 *   node scripts/lighthouse.mjs --json out.json  # also keeps the raw reports
 *
 * Accessibility, best practices and SEO must stay at or above their floors.
 * The performance score depends heavily on the machine running the audit, so
 * it is reported, and only a serious drop (below PERF_FLOOR) fails the run;
 * the layout-shift and label audits are gated individually because they do
 * not vary with CPU speed.
 */
import { writeFileSync } from 'node:fs';
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';

const BASE = process.env.LIGHTHOUSE_BASE ?? 'http://127.0.0.1:4173';
const PAGES = ['/', '/puzzles', '/play', '/learn', '/settings'];
const FLOORS = { accessibility: 0.95, 'best-practices': 0.9, seo: 0.9 };
// On GitHub's runners the pages score 79 to 90, a point or three apart from one run to the next. At
// 0.5 this let through a home page that spent two seconds parsing openings, at 51 to 64.
const PERF_FLOOR = 0.7;
// A busy machine can cost a page ten points or more, so one below the floor is measured again.
const PERF_RUNS = 3;
const CLS_LIMIT = 0.1;
const BINARY_AUDITS = ['label-content-name-mismatch', 'color-contrast', 'errors-in-console'];

const jsonIndex = process.argv.indexOf('--json');
const jsonPath = jsonIndex > -1 ? process.argv[jsonIndex + 1] : null;

// An unreachable server audits as a page of zeros; say what is wrong instead.
try {
  const probe = await fetch(BASE);
  if (!probe.ok) throw new Error(`HTTP ${probe.status}`);
} catch (error) {
  console.error(`Nothing is serving ${BASE} (${error.message}). Run \`npm run preview\` first.`);
  process.exit(2);
}

const chrome = await launch({
  chromePath: process.env.CHROME_PATH,
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
});
const failures = [];
const reports = {};
const audit = async (path) => {
  const { lhr } = await lighthouse(`${BASE}${path}`, {
    port: chrome.port,
    output: 'json',
    logLevel: 'error',
    onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
  });
  return lhr;
};
try {
  for (const path of PAGES) {
    const lhr = await audit(path);
    reports[path] = lhr;
    const score = (c) => Math.round((lhr.categories[c]?.score ?? 0) * 100);
    const cls = lhr.audits['cumulative-layout-shift']?.numericValue ?? 0;
    console.log(
      `${path.padEnd(10)} perf ${String(score('performance')).padStart(3)}  a11y ${score('accessibility')}  best ${score('best-practices')}  seo ${score('seo')}  CLS ${cls.toFixed(3)}  LCP ${lhr.audits['largest-contentful-paint']?.displayValue ?? '?'}`,
    );
    for (const [category, floor] of Object.entries(FLOORS)) {
      const s = lhr.categories[category]?.score ?? 0;
      if (s < floor) failures.push(`${path}: ${category} ${Math.round(s * 100)} < ${floor * 100}`);
    }
    let perf = lhr.categories.performance?.score ?? 0;
    for (let run = 1; run < PERF_RUNS && perf < PERF_FLOOR; run += 1) {
      const again = (await audit(path)).categories.performance?.score ?? 0;
      console.log(
        `${path.padEnd(10)} perf ${String(Math.round(again * 100)).padStart(3)}  measured again`,
      );
      perf = Math.max(perf, again);
    }
    if (perf < PERF_FLOOR)
      failures.push(`${path}: performance ${Math.round(perf * 100)} < ${PERF_FLOOR * 100}`);
    if (cls > CLS_LIMIT)
      failures.push(`${path}: cumulative layout shift ${cls.toFixed(3)} > ${CLS_LIMIT}`);
    for (const id of BINARY_AUDITS) {
      const audit = lhr.audits[id];
      if (!audit || audit.score === null || audit.score >= 1) continue;
      if (id === 'errors-in-console') {
        const errors = audit.details?.items ?? [];
        for (const item of errors) console.error(`${path}: ${item.description}`);
      }
      failures.push(`${path}: audit "${id}" failed (${audit.title})`);
    }
  }
} finally {
  await chrome.kill();
}

if (jsonPath) writeFileSync(jsonPath, JSON.stringify(reports));

if (failures.length) {
  console.error(`\nLighthouse regressions:\n  - ${failures.join('\n  - ')}`);
  process.exit(1);
}
console.log('\nLighthouse within limits.');
