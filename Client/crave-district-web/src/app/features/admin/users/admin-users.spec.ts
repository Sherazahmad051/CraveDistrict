import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthStore } from '../../../core/auth/auth.store';
import { apiUrl } from '../../../core/configuration/app-config';
import { ConfirmService } from '../../../shared/ui/modals/confirm.service';
import { AdminUsers } from './admin-users';

const USERS_URL = apiUrl('/api/v1/admin/users');

interface UserRow {
  id: string;
  email: string;
  role: string;
  active: boolean;
}

const users: UserRow[] = [
  { id: 'me-1', email: 'owner@cravdistrict.pk', role: 'Administrator', active: true },
  { id: 'u-2', email: 'cashier@cravdistrict.pk', role: 'Cashier', active: true },
  { id: 'u-3', email: 'kitchen@cravdistrict.pk', role: 'Kitchen', active: false },
];

function base64Url(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function staffToken(subject: string): string {
  const payload = { sub: subject, role: ['Administrator'], exp: Math.floor(Date.now() / 1000) + 3600 };
  return `${base64Url('{"alg":"HS256","typ":"JWT"}')}.${base64Url(JSON.stringify(payload))}.signature`;
}

describe('AdminUsers', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AdminUsers>;
  let confirm: ConfirmService;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [AdminUsers],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(AuthStore).setToken(staffToken('me-1'));
    http = TestBed.inject(HttpTestingController);
    confirm = TestBed.inject(ConfirmService);
    fixture = TestBed.createComponent(AdminUsers);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
  });

  function text(): string {
    return (fixture.nativeElement.textContent as string).replace(/\s+/g, ' ');
  }

  function buttons(root: ParentNode = fixture.nativeElement): HTMLButtonElement[] {
    return Array.from<HTMLButtonElement>(root.querySelectorAll('button'));
  }

  function findButton(label: string, root: ParentNode = fixture.nativeElement): HTMLButtonElement | undefined {
    return buttons(root).find(button => button.textContent?.replace(/\s+/g, ' ').trim() === label);
  }

  function rowFor(email: string): HTMLElement {
    return Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('tbody tr'))
      .find(row => row.textContent?.includes(email))!;
  }

  async function load(data: UserRow[] = users): Promise<void> {
    fixture.detectChanges();
    http.expectOne(USERS_URL).flush(data);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function settle(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
  }

  it('lists accounts with role and status, hides the role picker for yourself and blocks self-disable', async () => {
    await load();

    expect(text()).toContain('owner@cravdistrict.pk');
    expect(text()).toContain('(you)');
    expect(text()).toContain('Active');
    expect(text()).toContain('Disabled');

    const selfRow = rowFor('owner@cravdistrict.pk');
    expect(selfRow.querySelector('select')).toBeNull();
    expect(findButton('Disable', selfRow)!.disabled).toBe(true);
    expect(findButton('Reset password', selfRow)!.disabled).toBe(false);

    const cashierRow = rowFor('cashier@cravdistrict.pk');
    expect(cashierRow.querySelector('select')).not.toBeNull();
    expect(findButton('Change role', cashierRow)).toBeDefined();
    expect(findButton('Disable', cashierRow)!.disabled).toBe(false);

    const kitchenRow = rowFor('kitchen@cravdistrict.pk');
    expect(findButton('Enable', kitchenRow)).toBeDefined();
  });

  it('changes a role only after confirmation and reports the new role', async () => {
    await load();
    const cashierRow = rowFor('cashier@cravdistrict.pk');
    const select = cashierRow.querySelector('select') as HTMLSelectElement;
    select.value = 'Manager';

    findButton('Change role', cashierRow)!.click();
    fixture.detectChanges();
    http.expectNone(apiUrl('/api/v1/admin/users/u-2/role'));
    expect(confirm.request()?.title).toBe('Change role?');
    expect(confirm.request()?.message).toContain('from Cashier to Manager');

    confirm.respond(false);
    await settle();
    http.expectNone(apiUrl('/api/v1/admin/users/u-2/role'));

    findButton('Change role', rowFor('cashier@cravdistrict.pk'))!.click();
    await settle();
    confirm.respond(true);
    await settle();

    const request = http.expectOne(apiUrl('/api/v1/admin/users/u-2/role'));
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ role: 'Manager' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement;
    expect(status.textContent).toContain('cashier@cravdistrict.pk is now Manager.');
    http.expectOne(USERS_URL).flush(users.map(u => (u.id === 'u-2' ? { ...u, role: 'Manager' } : u)));
    await fixture.whenStable();
  });

  it('tells the administrator when the chosen role is already the current one', async () => {
    await load();
    const cashierRow = rowFor('cashier@cravdistrict.pk');
    (cashierRow.querySelector('select') as HTMLSelectElement).value = 'Cashier';

    findButton('Change role', cashierRow)!.click();
    fixture.detectChanges();

    expect(confirm.request()).toBeNull();
    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('That is already their role.');
  });

  it('confirms before disabling and posts the new active state', async () => {
    await load();

    findButton('Disable', rowFor('cashier@cravdistrict.pk'))!.click();
    fixture.detectChanges();
    expect(confirm.request()?.title).toBe('Disable user?');
    confirm.respond(true);
    await settle();

    const disable = http.expectOne(apiUrl('/api/v1/admin/users/u-2/active/false'));
    expect(disable.request.method).toBe('POST');
    disable.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('cashier@cravdistrict.pk disabled.');
    http.expectOne(USERS_URL).flush(users);
    await fixture.whenStable();
    fixture.detectChanges();

    // Enabling does not need a confirmation.
    findButton('Enable', rowFor('kitchen@cravdistrict.pk'))!.click();
    fixture.detectChanges();
    expect(confirm.request()).toBeNull();
    const enable = http.expectOne(apiUrl('/api/v1/admin/users/u-3/active/true'));
    enable.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('kitchen@cravdistrict.pk enabled.');
    http.expectOne(USERS_URL).flush(users);
    await fixture.whenStable();
  });

  it('resets a password only with a value and confirmation, then closes the form', async () => {
    await load();
    const kitchenRow = rowFor('kitchen@cravdistrict.pk');

    findButton('Reset password', kitchenRow)!.click();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input[aria-label="Temporary password for kitchen@cravdistrict.pk"]') as HTMLInputElement;
    expect(input).not.toBeNull();
    const resetForm = input.closest('form') as HTMLFormElement;

    // Empty password is caught before calling the API.
    resetForm.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')!.textContent).toContain('Enter a temporary password.');
    expect(confirm.request()).toBeNull();

    input.value = 'TempPass12345';
    resetForm.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(confirm.request()?.title).toBe('Set temporary password?');
    confirm.respond(true);
    await settle();

    const request = http.expectOne(apiUrl('/api/v1/admin/users/u-3/reset-password'));
    expect(request.request.body).toEqual({ newPassword: 'TempPass12345' });
    request.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(text()).toContain('Saved.');
    expect(fixture.nativeElement.querySelector('input[aria-label^="Temporary password"]')).toBeNull();
    http.expectOne(USERS_URL).flush(users);
    await fixture.whenStable();
  });

  it('adds a user, clears the form on success and shows server errors as an alert', async () => {
    await load();
    const addForm = fixture.nativeElement.querySelector('form') as HTMLFormElement;

    (fixture.nativeElement.querySelector('#user-email') as HTMLInputElement).value = 'new@cravdistrict.pk';
    (fixture.nativeElement.querySelector('#user-password') as HTMLInputElement).value = 'StrongPass123';
    (fixture.nativeElement.querySelector('#user-role') as HTMLSelectElement).value = 'Kitchen';
    addForm.dispatchEvent(new Event('submit'));

    const failed = http.expectOne(USERS_URL);
    expect(failed.request.method).toBe('POST');
    expect(failed.request.body).toEqual({ email: 'new@cravdistrict.pk', password: 'StrongPass123', role: 'Kitchen' });
    failed.flush({ detail: 'Passwords must have at least one digit.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Passwords must have at least one digit.');
    // A failed save keeps what was typed so it can be corrected.
    expect((fixture.nativeElement.querySelector('#user-email') as HTMLInputElement).value).toBe('new@cravdistrict.pk');
    expect((fixture.nativeElement.querySelector('#user-role') as HTMLSelectElement).value).toBe('Kitchen');

    addForm.dispatchEvent(new Event('submit'));
    const ok = http.expectOne(USERS_URL);
    ok.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(text()).toContain('Saved.');
    // The form is re-rendered clean after a successful save.
    expect((fixture.nativeElement.querySelector('#user-email') as HTMLInputElement).value).toBe('');
    http.expectOne(USERS_URL).flush(users);
    await fixture.whenStable();
  });

  it('shows the administrator-only error state when the list is refused', async () => {
    fixture.detectChanges();
    http.expectOne(USERS_URL).flush({}, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Only an administrator can see users.');
    (alert.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(USERS_URL).flush(users);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('cashier@cravdistrict.pk');
  });
});
