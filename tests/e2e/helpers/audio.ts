import { expect, type Page } from '@playwright/test';
import { readAudioConstructCount } from './fixtures.js';
import { getFreshState, waitForAppReady } from './state.js';
import type { SfxId, TapeId } from './types.js';

export async function assertPreGestureAudioLocked(page: Page): Promise<void> {
  const constructCount = await readAudioConstructCount(page);
  expect(constructCount).toBe(0);

  const state = await getFreshState(page);
  expect(state.audio.unlocked).toBe(false);
  expect(state.audio.contextState).not.toBe('running');
  expect(state.audio.currentTrackId).toBeNull();
}

export async function unlockAudioViaGesture(
  page: Page,
  gesture: 'click' | 'enter' | 'tap' = 'click',
): Promise<void> {
  const beforeState = await waitForAppReady(page);
  const shell = page.locator('#app-shell');
  await expect(shell).toBeVisible();

  if (gesture === 'enter') {
    await page.keyboard.press('Enter');
  } else if (gesture === 'tap') {
    await shell.tap({ position: { x: 4, y: 4 } });
  } else {
    await shell.click({ position: { x: 4, y: 4 } });
  }

  await expect
    .poll(
      async () => {
        const audio = (await getFreshState(page)).audio;
        return audio.unlocked && audio.contextState === 'running';
      },
      {
        timeout: 6_000,
        message: 'AudioContext must unlock and reach running state after user gesture',
      },
    )
    .toBe(true);

  if (gesture !== 'enter') {
    const afterState = await getFreshState(page);
    expect(
      afterState.appMode,
      `Non-navigating audio unlock (${gesture}) must preserve AppMode (${beforeState.appMode})`,
    ).toBe(beforeState.appMode);
  }
}

export async function assertAudioAdvancingAndActive(
  page: Page,
  windowMs = 300,
): Promise<{ startTime: number; endTime: number; peakEnergy: number }> {
  const initial = await getFreshState(page);
  expect(initial.audio.unlocked).toBe(true);
  expect(initial.audio.contextState).toBe('running');
  const startTime = initial.audio.currentTime;

  let peakEnergy = initial.audio.analyserEnergy;
  const steps = Math.max(3, Math.ceil(windowMs / 60));
  const stepMs = Math.ceil(windowMs / steps);

  for (let i = 0; i < steps; i += 1) {
    await page.waitForTimeout(stepMs);
    const snap = await getFreshState(page);
    if (snap.audio.analyserEnergy > peakEnergy) {
      peakEnergy = snap.audio.analyserEnergy;
    }
  }

  const endState = await getFreshState(page);
  expect(endState.audio.currentTime).toBeGreaterThan(startTime);
  expect(peakEnergy).toBeGreaterThan(0);

  return {
    startTime,
    endTime: endState.audio.currentTime,
    peakEnergy,
  };
}

export async function assertMuteSilencesAudio(page: Page, windowMs = 250): Promise<void> {
  await expect
    .poll(async () => (await getFreshState(page)).audio.muted, {
      timeout: 4_000,
    })
    .toBe(true);

  await page.waitForTimeout(windowMs);

  await expect
    .poll(async () => (await getFreshState(page)).audio.analyserEnergy, {
      timeout: 4_000,
      message: 'Muted audio must drop AnalyserNode energy to <= 0.001',
    })
    .toBeLessThanOrEqual(0.001);
}

export async function assertTrackId(page: Page, expectedTrackId: TapeId): Promise<void> {
  await expect
    .poll(async () => (await getFreshState(page)).audio.currentTrackId, {
      timeout: 6_000,
      message: `Expected active mixtape track to become ${expectedTrackId}`,
    })
    .toBe(expectedTrackId);
}

export async function assertLastSfxId(page: Page, expectedSfxId: SfxId): Promise<void> {
  await expect
    .poll(async () => (await getFreshState(page)).audio.lastSfxId, {
      timeout: 5_000,
      intervals: [16, 25, 40],
      message: `Expected audio.lastSfxId to record ${expectedSfxId}`,
    })
    .toBe(expectedSfxId);
}
