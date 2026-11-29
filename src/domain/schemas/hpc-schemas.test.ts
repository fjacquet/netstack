import { describe, expect, it } from 'vitest';
import { DEFAULT_HPC_INPUT } from './defaults';
import { HPCSizingInputSchema } from './hpc-input';
import { AppModeSchema } from './mode';
import { ProfileSchema } from './profile';

describe('HPC schemas', () => {
  it('parses DEFAULT_HPC_INPUT', () => {
    expect(HPCSizingInputSchema.safeParse(DEFAULT_HPC_INPUT).success).toBe(true);
  });

  it('rejects nicsPerNode 0 on compute', () => {
    const bad = { ...DEFAULT_HPC_INPUT, compute: { ...DEFAULT_HPC_INPUT.compute, nicsPerNode: 0 } };
    expect(HPCSizingInputSchema.safeParse(bad).success).toBe(false);
  });

  it('accepts storage null', () => {
    expect(HPCSizingInputSchema.safeParse({ ...DEFAULT_HPC_INPUT, storage: null }).success).toBe(true);
  });

  it('AppModeSchema accepts hpc', () => {
    expect(AppModeSchema.safeParse('hpc').success).toBe(true);
  });

  it('ProfileSchema accepts mode hpc', () => {
    const profile = {
      id: crypto.randomUUID(),
      name: 'p',
      mode: 'hpc',
      date: '2026-11-28T00:00:00Z',
      serverCount: 256,
      inputState: {},
    };
    expect(ProfileSchema.safeParse(profile).success).toBe(true);
  });
});
