import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiUrl } from '../../core/configuration/app-config';
import type { DiscountValidation } from './discount.models';

/** Promo code preview shared by the website checkout and POS. Placing an order rechecks the code on the server. */
@Injectable({ providedIn: 'root' })
export class DiscountApi {
  private readonly http = inject(HttpClient);

  validate(code: string, subtotal: number): Observable<DiscountValidation> {
    return this.http.post<DiscountValidation>(apiUrl('/api/v1/discounts/validate'), { code, subtotal });
  }
}
