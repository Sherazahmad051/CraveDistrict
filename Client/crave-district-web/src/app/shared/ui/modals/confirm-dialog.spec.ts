import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ConfirmDialog } from './confirm-dialog';
import { ConfirmService } from './confirm.service';

describe('ConfirmDialog', () => {
  let fixture: ComponentFixture<ConfirmDialog>;
  let service: ConfirmService;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [ConfirmDialog] });
    fixture = TestBed.createComponent(ConfirmDialog);
    service = TestBed.inject(ConfirmService);
    fixture.detectChanges();
  });

  function panel(): HTMLElement | null {
    return fixture.nativeElement.querySelector('[role="alertdialog"]');
  }

  function buttons(): HTMLButtonElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('[role="alertdialog"] button')) as HTMLButtonElement[];
  }

  it('renders nothing until a confirmation is requested', () => {
    expect(panel()).toBeNull();
  });

  it('shows the request text and resolves true when the confirm button is clicked', async () => {
    const answer = service.confirm({
      title: 'Delete promo code?', message: 'SAVE10 will stop working immediately.',
      confirmLabel: 'Delete', tone: 'danger',
    });
    fixture.detectChanges();

    expect(panel()?.textContent).toContain('Delete promo code?');
    expect(panel()?.textContent).toContain('SAVE10 will stop working immediately.');
    expect(buttons().map(button => button.textContent?.trim())).toEqual(['Cancel', 'Delete']);

    buttons()[1].click();
    await expect(answer).resolves.toBe(true);
    fixture.detectChanges();
    expect(panel()).toBeNull();
  });

  it('resolves false when cancelled or when Escape is pressed', async () => {
    const first = service.confirm({ title: 'Discard ticket?', message: 'The unsaved lines will be lost.' });
    fixture.detectChanges();
    buttons()[0].click();
    await expect(first).resolves.toBe(false);

    const second = service.confirm({ title: 'Discard ticket?', message: 'The unsaved lines will be lost.' });
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await expect(second).resolves.toBe(false);
    fixture.detectChanges();
    expect(panel()).toBeNull();
  });

  it('cancels a pending request when another one replaces it', async () => {
    const first = service.confirm({ title: 'First', message: 'One' });
    const second = service.confirm({ title: 'Second', message: 'Two' });
    fixture.detectChanges();

    await expect(first).resolves.toBe(false);
    expect(panel()?.textContent).toContain('Second');
  });
});
