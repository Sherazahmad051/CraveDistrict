/** Result of checking a promo code against a subtotal. The server is the source of truth. */
export interface DiscountValidation {
  valid: boolean;
  code: string;
  discountAmount: number;
  newTotal: number;
  message: string | null;
}
