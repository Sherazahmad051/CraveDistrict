import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import type { Slip } from '../billing.models';

@Component({
  selector: 'app-receipt-slip',
  imports: [DatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; }
    article { margin: 0 auto; font: 12px/1.35 monospace; overflow-wrap: anywhere; }
    .row { display: flex; justify-content: space-between; gap: 4px; }
    .center { text-align: center; }
    hr { border-top: 1px dashed black; margin: 4px 0; }
    img { display: block; margin: 0 auto; }
  `,
  template: `
    <article [style.width.mm]="width()">
      <div class="center">
        <img src="favicon.svg" alt="" width="36">
        <strong>{{ slip().restaurant }}</strong><div>{{ slip().address }}</div><div>{{ slip().phone }}</div>
        <div>Receipt #{{ slip().payment?.id }}</div>
        <div><strong>{{ slip().number }}</strong></div>
        <div>{{ slip().createdAt | date: 'dd/MM/yyyy HH:mm' }}</div>
        <div>{{ slip().type }} {{ slip().tableNumber ? 'Table ' + slip().tableNumber : '' }}</div>
      </div>
      <hr>
      @for (i of slip().items; track $index) {
        <div>{{ i.quantity }} x {{ i.name }} ({{ i.variant }})</div>
        @if (i.addons) { <div>+ {{ i.addons }}</div> }
        <div class="row"><span>@ {{ i.unitPrice | number }}</span><span>{{ i.lineTotal | number }}</span></div>
      }
      <hr>
      <div class="row"><span>Subtotal</span><span>{{ slip().subtotal | number }}</span></div>
      @if (slip().discountAmount) {
        <div class="row"><span>Discount{{ slip().discountCode ? ' (' + slip().discountCode + ')' : '' }}</span><span>-{{ slip().discountAmount | number }}</span></div>
      }
      <div class="row"><span>Tax</span><span>{{ slip().tax | number }}</span></div>
      <div class="row"><span>Delivery</span><span>{{ slip().deliveryFee | number }}</span></div>
      <div class="row"><strong>TOTAL Rs.</strong><strong>{{ slip().total | number }}</strong></div>
      <div class="row"><span>{{ slip().payment?.method }} received</span><span>{{ slip().payment?.tendered | number }}</span></div>
      <div class="row"><span>Change</span><span>{{ slip().payment?.change | number }}</span></div>
      <hr><div class="center">Thank you! Please visit again.</div>
    </article>
  `,
})
export class ReceiptSlip {
  readonly slip = input.required<Slip>();
  readonly width = input(72);
}
