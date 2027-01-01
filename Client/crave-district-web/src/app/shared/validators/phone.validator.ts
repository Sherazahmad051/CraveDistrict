import { Validators } from '@angular/forms';

/** Pakistani mobile format used by the public checkout: 03XXXXXXXXX. */
export const PHONE_PATTERN = /^03\d{9}$/;
export const phoneValidator = Validators.pattern(PHONE_PATTERN);
