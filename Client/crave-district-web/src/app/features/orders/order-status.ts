import type { BadgeTone } from '../../shared/ui/badges/badge';

/** Customer-facing progress steps, in the order the kitchen moves an order through them. */
export interface TrackingStep {
  status: string;
  label: string;
  description: string;
}

export const TRACKING_STEPS: readonly TrackingStep[] = [
  { status: 'Pending', label: 'Order received', description: 'We have your order and will confirm it shortly.' },
  { status: 'Confirmed', label: 'Confirmed', description: 'The kitchen has accepted your order.' },
  { status: 'Preparing', label: 'In the kitchen', description: 'Your food is being cooked to order.' },
  { status: 'Ready', label: 'Ready', description: 'Your order is ready for pickup or hand-off.' },
  { status: 'Completed', label: 'Completed', description: 'Your order has been handed over. Enjoy!' },
];

/** Index of the current step, or -1 when the order was cancelled. */
export function trackingStepIndex(status: string): number {
  return TRACKING_STEPS.findIndex(step => step.status === status);
}

export function isActiveStatus(status: string): boolean {
  return status !== 'Completed' && status !== 'Cancelled';
}

export function statusTone(status: string): BadgeTone {
  switch (status) {
    case 'Pending': return 'warning';
    case 'Confirmed': return 'info';
    case 'Preparing': return 'brand';
    case 'Ready': return 'success';
    case 'Completed': return 'success';
    case 'Cancelled': return 'danger';
    default: return 'neutral';
  }
}

export function orderTypeLabel(type: string | undefined | null): string {
  switch (type) {
    case 'takeaway':
    case 'Takeaway': return 'Takeaway';
    case 'delivery':
    case 'Delivery': return 'Delivery';
    case 'DineIn': return 'Dine-in';
    default: return type ?? '';
  }
}
