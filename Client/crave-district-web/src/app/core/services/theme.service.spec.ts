import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeService } from './theme.service';

type ChangeListener = (event: MediaQueryListEvent) => void;

function mockMatchMedia(initial: boolean) {
  const listeners: ChangeListener[] = [];
  const query = {
    matches: initial,
    media: '(prefers-color-scheme: dark)',
    addEventListener: (_type: string, listener: ChangeListener) => listeners.push(listener),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  };
  vi.stubGlobal('matchMedia', vi.fn(() => query));
  return {
    fire(matches: boolean) {
      query.matches = matches;
      for (const listener of listeners) listener({ matches } as MediaQueryListEvent);
    },
  };
}

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete document.documentElement.dataset['theme'];
  });

  it('defaults to light and marks the document even when the OS prefers dark', () => {
    mockMatchMedia(true);
    const service = TestBed.inject(ThemeService);
    TestBed.tick();

    expect(service.mode()).toBe('light');
    expect(service.resolved()).toBe('light');
    expect(document.documentElement.dataset['theme']).toBe('light');
  });

  it('toggles to dark, persists the choice and mirrors it onto <html>', () => {
    mockMatchMedia(false);
    const service = TestBed.inject(ThemeService);
    TestBed.tick();

    service.toggle();
    TestBed.tick();

    expect(service.mode()).toBe('dark');
    expect(service.resolved()).toBe('dark');
    expect(localStorage.getItem('crave-theme')).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');

    service.toggle();
    TestBed.tick();
    expect(service.resolved()).toBe('light');
    expect(localStorage.getItem('crave-theme')).toBe('light');
  });

  it('restores a saved dark preference on startup', () => {
    localStorage.setItem('crave-theme', 'dark');
    mockMatchMedia(false);

    const service = TestBed.inject(ThemeService);
    TestBed.tick();

    expect(service.resolved()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('follows the OS preference while set to system and reacts to changes', () => {
    const media = mockMatchMedia(true);
    const service = TestBed.inject(ThemeService);
    TestBed.tick();

    service.setMode('system');
    TestBed.tick();
    expect(service.resolved()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');

    media.fire(false);
    TestBed.tick();
    expect(service.resolved()).toBe('light');
    expect(document.documentElement.dataset['theme']).toBe('light');
  });
});
