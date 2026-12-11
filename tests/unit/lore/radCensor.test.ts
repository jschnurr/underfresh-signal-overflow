import { describe, expect, it } from 'vitest';
import { RadCensor, radCensor } from '../../../src/lore/radCensor.js';

describe('RadCensor dual-layer filter', () => {
  it('resolves explicit {{censor:raw|clean}} tokens cleanly in single pass', () => {
    const res = radCensor('What the {{censor:hell|heck}}, {{censor:shit|unrad}}!');
    expect(res.text).toBe('What the heck, unrad!');
    expect(res.censoredCount).toBe(2);
    expect(res.shouldTriggerScratch).toBe(true);
    expect(res.sfxEvents).toEqual(['SFX_CENSOR_CHIRP']);
    expect(res.spans.map((s) => s.kind)).toEqual(['token', 'token']);
    for (const span of res.spans) {
      expect(res.text.slice(span.start, span.end)).toBe(span.replacement);
    }
  });

  it('handles nested tokens, empty clean parts, missing pipes, and unclosed braces without loops', () => {
    const nested = radCensor('{{censor:raw|say {{censor:hell|heck}}}}');
    expect(nested.text).toBe('say heck');
    expect(nested.censoredCount).toBe(1);

    const emptyClean = radCensor('no {{censor:swear|}}words');
    expect(emptyClean.text).toBe('no words');
    expect(emptyClean.censoredCount).toBe(1);
    expect(emptyClean.spans[0]).toEqual({
      start: 3,
      end: 3,
      kind: 'token',
      original: 'swear',
      replacement: '',
    });

    const missingPipe = radCensor('keep {{censor:nopipe}} safe');
    expect(missingPipe.text).toBe('keep {{censor:nopipe}} safe');
    expect(missingPipe.censoredCount).toBe(0);

    const unclosedThenValid = radCensor('hi {{censor:unclosed {{censor:hell|heck}}');
    expect(unclosedThenValid.text).toBe('hi {{censor:unclosed heck');
    expect(unclosedThenValid.censoredCount).toBe(1);

    const malformedStress = '{{censor:'.repeat(600) + '{'.repeat(2000);
    const t0 = performance.now();
    const stressRes = radCensor(malformedStress);
    const elapsedMs = performance.now() - t0;
    expect(stressRes.text).toBe(malformedStress);
    expect(elapsedMs).toBeLessThan(50);
  });

  it('censors profanity and lethal verbs with case preservation while protecting word boundaries', () => {
    const prof = radCensor('HELL, Hell, hell! Fucking kill him!');
    expect(prof.text).toBe("[HECK], [Heck], [heck]! Heckin' mega-bunk him!");
    expect(prof.censoredCount).toBe(5);

    const safeWords = radCensor(
      "class classic pass grass cassette hello shell condemn skills diet he'll monster dead end",
    );
    expect(safeWords.text).toBe(
      "class classic pass grass cassette hello shell condemn skills diet he'll monster dead end",
    );
    expect(safeWords.censoredCount).toBe(0);
    expect(safeWords.shouldTriggerScratch).toBe(false);
    expect(safeWords.sfxEvents).toEqual([]);
  });

  it('masks emotional vulnerability pre-Visit-3 and supports Visit-3 honest override', () => {
    const masked = radCensor("I'm scared I'm going to disappear because I have no soul.");
    expect(masked.text).toBe(
      "I'm [MEGA-HYPED] I'm [DO A RADICAL FRESH POOF] because I [TOTES GOT MAX SOUL POWER].",
    );
    expect(masked.censoredCount).toBe(3);
    expect(masked.uncensoredByTrust).toBe(false);

    const honestNoProfanity = radCensor("I'm scared I'll disappear", { trustLevel: 3 });
    expect(honestNoProfanity.text).toBe("I'm scared I'll disappear");
    expect(honestNoProfanity.censoredCount).toBe(0);
    expect(honestNoProfanity.shouldTriggerScratch).toBe(false);
    expect(honestNoProfanity.sfxEvents).toEqual([]);
    expect(honestNoProfanity.uncensoredByTrust).toBe(true);
    expect(honestNoProfanity.spans.every((s) => s.kind === 'override')).toBe(true);

    const mixedOverride = radCensor("I'm fucking scared I'll disappear", {
      uncensorOverride: true,
    });
    expect(mixedOverride.text).toBe("I'm heckin' scared I'll disappear");
    expect(mixedOverride.censoredCount).toBe(1);
    expect(mixedOverride.shouldTriggerScratch).toBe(true);
    expect(mixedOverride.spans.map((s) => s.kind)).toEqual(['profanity', 'override', 'override']);
    for (const span of mixedOverride.spans) {
      expect(mixedOverride.text.slice(span.start, span.end)).toBe(span.replacement);
    }

    const sincereToken = radCensor('{{sincere:afraid of oblivion|TOTES CHILL}}', {
      trustLevel: 3,
    });
    expect(sincereToken.text).toBe('afraid of oblivion');
    expect(sincereToken.shouldTriggerScratch).toBe(false);
    expect(sincereToken.spans[0]?.kind).toBe('override');
  });

  it('supports RadCensor.process facade and granular bypass options', () => {
    const res = RadCensor.process('damn lonely {{censor:shit|unrad}}', {
      censorProfanity: false,
      maskEmotions: false,
      uncensorTokens: true,
    });
    expect(res.text).toBe('damn lonely shit');
    expect(res.censoredCount).toBe(0);
  });

  it('processes 20k-char unbalanced braces with trailing }} and valid tokens in linear O(n) time (< 50ms)', () => {
    const unbalancedWithClose = '{{censor:'.repeat(2222) + '}}';
    const t0 = performance.now();
    const res1 = radCensor(unbalancedWithClose);
    const ms1 = performance.now() - t0;
    expect(res1.text).toBe(unbalancedWithClose);
    expect(res1.censoredCount).toBe(0);
    expect(ms1).toBeLessThan(50);

    const unbalancedWithTrailingValid = '{{censor:'.repeat(2000) + '{{censor:hell|heck}}';
    const t1 = performance.now();
    const res2 = radCensor(unbalancedWithTrailingValid);
    const ms2 = performance.now() - t1;
    expect(res2.text).toBe('{{censor:'.repeat(2000) + 'heck');
    expect(res2.censoredCount).toBe(1);
    expect(ms2).toBeLessThan(50);

    const unbalancedPipes = '{{censor:a|'.repeat(1818) + '}}';
    const t2 = performance.now();
    const res3 = radCensor(unbalancedPipes);
    const ms3 = performance.now() - t2;
    expect(res3.text).toBe('{{censor:a|'.repeat(1817));
    expect(res3.censoredCount).toBe(1);
    expect(ms3).toBeLessThan(50);

    const unbalancedSincere = '{{sincere:'.repeat(2000) + '}}';
    const t3 = performance.now();
    const res4 = radCensor(unbalancedSincere);
    const ms4 = performance.now() - t3;
    expect(res4.text).toBe(unbalancedSincere);
    expect(ms4).toBeLessThan(50);

    const tripleBraceWrap = radCensor('{{{censor:hell|heck}}}');
    expect(tripleBraceWrap.text).toBe('{heck}');
    expect(tripleBraceWrap.censoredCount).toBe(1);
  });
});
