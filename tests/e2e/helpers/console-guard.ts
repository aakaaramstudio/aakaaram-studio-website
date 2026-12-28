import { expect, type Page } from '@playwright/test';

export interface ConsoleGuard {
  errors: string[];
  pageErrors: string[];
  ignoredOfflineFontErrors: string[];
  assertClean: (contextLabel?: string) => void;
  reset: () => void;
}

const OFFLINE_FONT_URL_RE = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//i;

export function attachConsoleGuard(page: Page): ConsoleGuard {
  const errors: string[] = [];
  const pageErrors: string[] = [];
  const ignoredOfflineFontErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      const locUrl = msg.location()?.url || '';
      if (
        text === 'Failed to load resource: net::ERR_NAME_NOT_RESOLVED' &&
        OFFLINE_FONT_URL_RE.test(locUrl)
      ) {
        ignoredOfflineFontErrors.push(`${text} [${locUrl}]`);
        return;
      }
      errors.push(locUrl ? `${text} [${locUrl}]` : text);
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err instanceof Error ? `${err.name}: ${err.message}` : String(err));
  });

  return {
    errors,
    pageErrors,
    ignoredOfflineFontErrors,
    assertClean(contextLabel = 'page') {
      expect(
        errors,
        `Expected zero console.error messages on ${contextLabel}, found: ${JSON.stringify(errors)}`
      ).toEqual([]);
      expect(
        pageErrors,
        `Expected zero uncaught pageerror exceptions on ${contextLabel}, found: ${JSON.stringify(pageErrors)}`
      ).toEqual([]);
    },
    reset() {
      errors.length = 0;
      pageErrors.length = 0;
      ignoredOfflineFontErrors.length = 0;
    },
  };
}

export async function assertNoBrokenImages(page: Page): Promise<void> {
  // Step-scroll down the document so loading="lazy" images enter the viewport and load
  await page.evaluate(async () => {
    const step = Math.max(250, Math.floor(window.innerHeight * 0.75));
    const maxScroll = document.documentElement.scrollHeight;
    for (let y = 0; y <= maxScroll; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 80));
    }
    window.scrollTo(0, 0);
  });

  const images = page.locator('img');
  const count = await images.count();
  const broken: Array<{ src: string; alt: string; complete: boolean; naturalWidth: number }> = [];

  for (let i = 0; i < count; i++) {
    const img = images.nth(i);
    const isVisible = await img.isVisible().catch(() => false);
    if (isVisible) {
      await img.scrollIntoViewIfNeeded().catch(() => undefined);
    }

    const state = await img.evaluate(async (el: HTMLImageElement) => {
      if (!el.complete) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 4000);
          el.addEventListener(
            'load',
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true }
          );
          el.addEventListener(
            'error',
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true }
          );
        });
      }
      return {
        src: el.getAttribute('src') || el.currentSrc || '',
        alt: el.getAttribute('alt') || '',
        complete: el.complete,
        naturalWidth: el.naturalWidth,
        hiddenLazy:
          window.getComputedStyle(el).display === 'none' &&
          el.getAttribute('loading') === 'lazy',
      };
    });

    if (state.hiddenLazy) {
      continue;
    }

    if (!state.complete || state.naturalWidth <= 0) {
      broken.push({
        src: state.src,
        alt: state.alt,
        complete: state.complete,
        naturalWidth: state.naturalWidth,
      });
    }
  }

  expect(
    broken,
    `Expected all images to load with naturalWidth > 0, broken images: ${JSON.stringify(broken)}`
  ).toEqual([]);
}

export async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const dims = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));

  expect(
    dims.scrollWidth,
    `Horizontal overflow detected: scrollWidth (${dims.scrollWidth}) > innerWidth (${dims.innerWidth})`
  ).toBeLessThanOrEqual(dims.innerWidth);
}
