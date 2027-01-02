import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RevealDirective } from './reveal.directive';

@Component({
  imports: [RevealDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p appReveal [appRevealDelay]="120">Story</p>`,
})
class Host {}

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: reduce, addEventListener: vi.fn(), addListener: vi.fn() })));
}

describe('RevealDirective', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [Host] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function paragraph(): HTMLElement {
    return fixture.nativeElement.querySelector('p') as HTMLElement;
  }

  it('shows content immediately when the visitor prefers reduced motion', () => {
    mockReducedMotion(true);
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    expect(paragraph().classList.contains('cd-reveal')).toBe(true);
    expect(paragraph().classList.contains('cd-reveal-visible')).toBe(true);
  });

  it('waits for the element to intersect, then reveals it once and disconnects', () => {
    mockReducedMotion(false);
    const callbacks: IntersectionObserverCallback[] = [];
    const disconnect = vi.fn();
    const observe = vi.fn();
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback) { callbacks.push(callback); }
      observe = observe;
      disconnect = disconnect;
      unobserve = vi.fn();
    });

    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    const element = paragraph();
    expect(observe).toHaveBeenCalledWith(element);
    expect(element.classList.contains('cd-reveal')).toBe(true);
    expect(element.classList.contains('cd-reveal-visible')).toBe(false);
    expect(element.style.getPropertyValue('--cd-reveal-delay')).toBe('120ms');

    callbacks[0]([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(element.classList.contains('cd-reveal-visible')).toBe(false);

    callbacks[0]([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(element.classList.contains('cd-reveal-visible')).toBe(true);
    expect(disconnect).toHaveBeenCalled();

    fixture.destroy();
  });

  it('reveals content when IntersectionObserver is unavailable', () => {
    mockReducedMotion(false);
    vi.stubGlobal('IntersectionObserver', undefined);
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    expect(paragraph().classList.contains('cd-reveal-visible')).toBe(true);
  });
});
