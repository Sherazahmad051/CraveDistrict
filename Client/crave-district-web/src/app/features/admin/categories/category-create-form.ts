import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonDirective } from '../../../shared/ui/buttons/button.directive';
import { InputDirective } from '../../../shared/ui/inputs/input.directive';

/** Quick "add category" form shared by the Categories and Products screens. */
@Component({
  selector: 'app-category-create-form',
  imports: [ButtonDirective, InputDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="flex flex-wrap items-end gap-2" (submit)="submit($event, name)">
      <div class="min-w-56 flex-1">
        <label for="new-category" class="cd-sr-only">New category</label>
        <input #name id="new-category" appInput placeholder="New category" aria-label="New category"
               maxlength="80" autocomplete="off" required [disabled]="busy()" />
      </div>
      <button type="submit" appButton variant="primary" [disabled]="busy()">
        {{ busy() ? 'Adding...' : 'Add category' }}
      </button>
    </form>
  `,
  host: { class: 'block' },
})
export class CategoryCreateForm {
  /** True while the parent is saving, so the button reads "Adding..." and repeats are ignored. */
  readonly busy = input(false);
  readonly create = output<string>();

  protected submit(event: Event, name: HTMLInputElement): void {
    event.preventDefault();
    if (this.busy()) return;
    const value = name.value.trim();
    if (!value) return;
    this.create.emit(value);
  }
}
