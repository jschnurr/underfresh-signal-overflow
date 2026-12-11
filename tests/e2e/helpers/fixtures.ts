import {
  test as base,
  expect,
  type ConsoleMessage,
  type Page,
  type Request,
  type Response,
} from '@playwright/test';
import { BUNDLED_FONT_FAMILIES, type FreshWindow } from './types.js';

export interface RuntimeGuardLogs {
  consoleErrors: string[];
  autoplayWarnings: string[];
  pageErrors: string[];
  externalRequests: string[];
  failedRequests: string[];
  badResponses: string[];
}

const AUTOPLAY_WARNING_RE = /AudioContext|autoplay|not allowed to start/i;

function isAllowedRequestUrl(rawUrl: string): boolean {
  if (rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) {
    return true;
  }
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export async function installAudioContextSpy(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const win = window as unknown as {
      AudioContext?: typeof AudioContext | undefined;
      webkitAudioContext?: typeof AudioContext | undefined;
      OfflineAudioContext?: typeof OfflineAudioContext | undefined;
      webkitOfflineAudioContext?: typeof OfflineAudioContext | undefined;
      __AUDIO_CONSTRUCT_COUNT__?: number | undefined;
      __AUDIO_SPY_INSTALLED__?: boolean | undefined;
    };

    win.__AUDIO_CONSTRUCT_COUNT__ = 0;
    win.__AUDIO_SPY_INSTALLED__ = true;

    const wrapConstructor = <TCtor extends abstract new (...ctorArgs: never[]) => object>(
      Ctor: TCtor,
    ): TCtor => {
      return new Proxy(Ctor, {
        construct(
          target: TCtor,
          args: unknown[],
          newTarget: abstract new (...ctorArgs: unknown[]) => unknown,
        ): object {
          win.__AUDIO_CONSTRUCT_COUNT__ = (win.__AUDIO_CONSTRUCT_COUNT__ ?? 0) + 1;
          const instance: unknown = Reflect.construct(
            target as unknown as abstract new (...ctorArgs: unknown[]) => object,
            args,
            newTarget,
          );
          return instance as object;
        },
      });
    };

    if (typeof win.AudioContext === 'function') {
      win.AudioContext = wrapConstructor(win.AudioContext);
    }
    if (typeof win.webkitAudioContext === 'function') {
      win.webkitAudioContext = wrapConstructor(win.webkitAudioContext);
    }
    if (typeof win.OfflineAudioContext === 'function') {
      win.OfflineAudioContext = wrapConstructor(win.OfflineAudioContext);
    }
    if (typeof win.webkitOfflineAudioContext === 'function') {
      win.webkitOfflineAudioContext = wrapConstructor(win.webkitOfflineAudioContext);
    }
  });
}

export async function readAudioConstructCount(page: Page): Promise<number> {
  const result = await page.evaluate((): { installed: boolean; count: number | null } => {
    const win = window as unknown as FreshWindow;
    return {
      installed: win.__AUDIO_SPY_INSTALLED__ === true,
      count:
        typeof win.__AUDIO_CONSTRUCT_COUNT__ === 'number' ? win.__AUDIO_CONSTRUCT_COUNT__ : null,
    };
  });
  if (!result.installed || result.count === null) {
    throw new Error(
      'AudioContext spy is not installed on this page (__AUDIO_SPY_INSTALLED__ !== true). Call installAudioContextSpy(page) before navigation.',
    );
  }
  return result.count;
}

export async function assertFontsLoaded(page: Page): Promise<void> {
  const result = await page.evaluate(
    async (
      families: readonly string[],
    ): Promise<{
      ready: boolean;
      missingFamilies: string[];
      unloadedFamilies: string[];
    }> => {
      await document.fonts.ready;

      const loadTargets = [
        '16px "Press Start 2P"',
        '16px "VT323"',
        '16px "Bangers"',
        '16px "Rubik Glitch"',
        '16px "Comic Neue"',
        '700 16px "Comic Neue"',
      ];
      await Promise.all(loadTargets.map((descriptor) => document.fonts.load(descriptor)));
      await document.fonts.ready;

      const registeredFamilies = new Set<string>();
      const loadedFamilies = new Set<string>();

      document.fonts.forEach((face) => {
        const cleanFamily = face.family.replace(/^['"]|['"]$/g, '');
        registeredFamilies.add(cleanFamily);
        if (face.status === 'loaded') {
          loadedFamilies.add(cleanFamily);
        }
      });

      const missingFamilies: string[] = [];
      const unloadedFamilies: string[] = [];

      for (const family of families) {
        if (!registeredFamilies.has(family)) {
          missingFamilies.push(family);
        } else if (!loadedFamilies.has(family)) {
          unloadedFamilies.push(family);
        }
      }

      return {
        ready: document.fonts.status === 'loaded',
        missingFamilies,
        unloadedFamilies,
      };
    },
    BUNDLED_FONT_FAMILIES,
  );

  expect(result.ready, 'document.fonts.status must reach loaded').toBe(true);
  expect(
    result.missingFamilies,
    `Missing bundled @fontsource font families: ${result.missingFamilies.join(', ')}`,
  ).toEqual([]);
  expect(
    result.unloadedFamilies,
    `Unloaded @fontsource font families: ${result.unloadedFamilies.join(', ')}`,
  ).toEqual([]);
}

export function attachRuntimeGuards(page: Page): RuntimeGuardLogs {
  const logs: RuntimeGuardLogs = {
    consoleErrors: [],
    autoplayWarnings: [],
    pageErrors: [],
    externalRequests: [],
    failedRequests: [],
    badResponses: [],
  };

  page.on('console', (msg: ConsoleMessage) => {
    const text = msg.text();
    if (msg.type() === 'error') {
      logs.consoleErrors.push(text);
    } else if (msg.type() === 'warning' && AUTOPLAY_WARNING_RE.test(text)) {
      logs.autoplayWarnings.push(text);
    }
  });

  page.on('pageerror', (err: Error) => {
    logs.pageErrors.push(err.message);
  });

  page.on('request', (req: Request) => {
    const url = req.url();
    if (!isAllowedRequestUrl(url)) {
      logs.externalRequests.push(url);
    }
  });

  page.on('requestfailed', (req: Request) => {
    const failureText = req.failure()?.errorText ?? 'unknown failure';
    logs.failedRequests.push(`${req.url()} (${failureText})`);
  });

  page.on('response', (res: Response) => {
    if (res.status() >= 400) {
      logs.badResponses.push(`${String(res.status())} ${res.url()}`);
    }
  });

  return logs;
}

export function assertRuntimeGuardsClean(logs: RuntimeGuardLogs): void {
  expect(logs.consoleErrors, 'Zero console.error messages permitted').toEqual([]);
  expect(logs.autoplayWarnings, 'Zero Web Audio autoplay console warnings permitted').toEqual([]);
  expect(logs.pageErrors, 'Zero uncaught pageerror exceptions permitted').toEqual([]);
  expect(logs.externalRequests, 'Zero non-127.0.0.1 outbound requests permitted').toEqual([]);
  expect(logs.failedRequests, 'Zero failed network requests permitted').toEqual([]);
  expect(logs.badResponses, 'Zero HTTP >= 400 responses permitted').toEqual([]);
}

export const test = base.extend({
  page: async ({ page }, use) => {
    const logs = attachRuntimeGuards(page);
    await installAudioContextSpy(page);
    await use(page);
    assertRuntimeGuardsClean(logs);
  },
});

export { expect };
export type { Page };
