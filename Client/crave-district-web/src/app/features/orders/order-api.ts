import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiUrl } from '../../core/configuration/app-config';
import type {
  OrderQuote,
  OrderQuoteRequest,
  PaymentMethod,
  PaymentResult,
  PlaceOrderRequest,
  PlacedOrder,
  PosOrderRequest,
  PosOrderResult,
} from './order.models';

/** Order endpoints shared by the website checkout, POS and kitchen screens. */
@Injectable({ providedIn: 'root' })
export class OrderApi {
  private readonly http = inject(HttpClient);

  place(body: PlaceOrderRequest, idempotencyKey: string): Observable<PlacedOrder> {
    return this.http.post<PlacedOrder>(apiUrl('/api/v1/orders'), body, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }

  /** Authoritative totals preview (tax, delivery fee, promo discount). Saves nothing. */
  quote(body: OrderQuoteRequest): Observable<OrderQuote> {
    return this.http.post<OrderQuote>(apiUrl('/api/v1/orders/quote'), body);
  }

  placePosOrder(body: PosOrderRequest, idempotencyKey: string): Observable<PosOrderResult> {
    return this.http.post<PosOrderResult>(apiUrl('/api/v1/pos/orders'), body, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }

  updateStatus(orderNumber: string, next: string): Observable<void> {
    return this.http.post<void>(
      apiUrl(`/api/v1/orders/${encodeURIComponent(orderNumber)}/status/${encodeURIComponent(next)}`),
      {},
    );
  }

  takePayment(orderNumber: string, method: PaymentMethod, tendered: number): Observable<PaymentResult> {
    return this.http.post<PaymentResult>(
      apiUrl(`/api/v1/pos/orders/${encodeURIComponent(orderNumber)}/payment`),
      { method, tendered },
    );
  }
}
