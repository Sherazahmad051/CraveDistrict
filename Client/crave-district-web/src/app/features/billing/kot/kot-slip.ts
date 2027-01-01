import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import type { Slip } from '../billing.models';

@Component({
  selector: 'app-kot-slip',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; }
    article { margin: 0 auto; font: 12px/1.35 monospace; overflow-wrap: anywhere; }
    .center { text-align: center; }
    hr { border-top: 1px dashed black; margin: 4px 0; }
  `,
  template: `
    <article [style.width.mm]="width()">
      <div class="center">
        <strong>KITCHEN ORDER TICKET</strong>
        <div><strong>{{ slip().number }}</strong></div>
        <div>{{ slip().createdAt | date: 'dd/MM/yyyy HH:mm' }}</div>
        <div>{{ slip().type }} {{ slip().tableNumber ? 'Table ' + slip().tableNumber : '' }}</div>
      </div>
      <hr>
      @for (i of slip().items; track $index) {
        <div>{{ i.quantity }} x {{ i.name }} ({{ i.variant }})</div>
        @if (i.addons) { <div>+ {{ i.addons }}</div> }
      }
    </article>
  `,
})
export class KotSlip {
  readonly slip = input.required<Slip>();
  readonly width = input(72);
}
