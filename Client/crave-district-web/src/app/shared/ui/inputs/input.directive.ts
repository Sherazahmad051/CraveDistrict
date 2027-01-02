import { Directive } from '@angular/core';

/** Applies the design-system input styling to native inputs, selects and textareas. */
@Directive({
  selector: 'input[appInput], select[appInput], textarea[appInput]',
  host: { class: 'cd-input' },
})
export class InputDirective {}
