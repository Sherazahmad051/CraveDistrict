import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { ADMIN_FORM_STYLES } from '../admin-page';

@Component({
  selector: 'app-category-create-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ADMIN_FORM_STYLES,
  template: `
    <form class="flex gap-2" (submit)="$event.preventDefault(); add(name.value); name.value = ''">
      <input #name placeholder="New category" aria-label="New category" required>
      <button type="submit">Add category</button>
    </form>
  `,
})
export class CategoryCreateForm {
  readonly create = output<string>();

  protected add(name: string): void {
    const value = name.trim();
    if (value) this.create.emit(value);
  }
}
