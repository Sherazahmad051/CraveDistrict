import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { PHONE_PATTERN, phoneValidator } from './phone.validator';

function errorsFor(value: string) {
  return new FormControl(value, { validators: phoneValidator }).errors;
}

describe('phoneValidator', () => {
  it('accepts the Pakistani mobile format 03XXXXXXXXX', () => {
    expect(PHONE_PATTERN.test('03001234567')).toBe(true);
    expect(errorsFor('03001234567')).toBeNull();
    expect(errorsFor('03112345678')).toBeNull();
  });

  it('rejects wrong lengths, prefixes and characters', () => {
    for (const value of [
      '0300123456', '030012345678', '04001234567', '13001234567',
      '0300-1234567', '0300 1234567', 'abcdefghijk',
    ]) {
      expect(errorsFor(value), value).toHaveProperty('pattern');
    }
  });

  it('leaves an empty value to the required validator', () => {
    expect(errorsFor('')).toBeNull();
  });
});
