import { describe, expect, it } from 'vitest';
import { loadConfig } from './config';

describe('loadConfig', () => {
  it('applies defaults when variables are absent', () => {
    expect(loadConfig({})).toEqual({ PORT: 3000, LOG_LEVEL: 'info', RATE_LIMIT_PER_MINUTE: 100 });
  });

  it('parses numbers from strings', () => {
    expect(loadConfig({ PORT: '8080' }).PORT).toBe(8080);
  });

  it.each(['0', '65536', '30.5'])('rejects PORT=%s', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow(/PORT/);
  });

  it.each(['0', '-1', '1.5', 'abc'])('rejects RATE_LIMIT_PER_MINUTE=%s', (limit) => {
    expect(() => loadConfig({ RATE_LIMIT_PER_MINUTE: limit })).toThrow(/RATE_LIMIT_PER_MINUTE/);
  });

  it('names every invalid variable', () => {
    expect(() => loadConfig({ PORT: 'abc', LOG_LEVEL: 'loud' })).toThrow(/PORT[\s\S]*LOG_LEVEL/);
  });
});
