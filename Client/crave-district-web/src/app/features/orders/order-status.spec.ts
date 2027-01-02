import { describe, expect, it } from 'vitest';
import { TRACKING_STEPS, isActiveStatus, orderTypeLabel, statusTone, trackingStepIndex } from './order-status';

describe('order status helpers', () => {
  it('maps the kitchen sequence to tracking steps in order', () => {
    expect(TRACKING_STEPS.map(step => step.status)).toEqual(['Pending', 'Confirmed', 'Preparing', 'Ready', 'Completed']);
    expect(trackingStepIndex('Pending')).toBe(0);
    expect(trackingStepIndex('Preparing')).toBe(2);
    expect(trackingStepIndex('Completed')).toBe(4);
    expect(trackingStepIndex('Cancelled')).toBe(-1);
    expect(trackingStepIndex('Bogus')).toBe(-1);
  });

  it('treats only Completed and Cancelled as inactive', () => {
    expect(isActiveStatus('Pending')).toBe(true);
    expect(isActiveStatus('Confirmed')).toBe(true);
    expect(isActiveStatus('Preparing')).toBe(true);
    expect(isActiveStatus('Ready')).toBe(true);
    expect(isActiveStatus('Completed')).toBe(false);
    expect(isActiveStatus('Cancelled')).toBe(false);
  });

  it('picks a distinct, contrast-checked badge tone per status', () => {
    expect(statusTone('Pending')).toBe('warning');
    expect(statusTone('Confirmed')).toBe('info');
    expect(statusTone('Preparing')).toBe('brand');
    expect(statusTone('Ready')).toBe('success');
    expect(statusTone('Completed')).toBe('success');
    expect(statusTone('Cancelled')).toBe('danger');
    expect(statusTone('Something else')).toBe('neutral');
  });

  it('labels order types from both the website and POS spellings', () => {
    expect(orderTypeLabel('takeaway')).toBe('Takeaway');
    expect(orderTypeLabel('Takeaway')).toBe('Takeaway');
    expect(orderTypeLabel('delivery')).toBe('Delivery');
    expect(orderTypeLabel('Delivery')).toBe('Delivery');
    expect(orderTypeLabel('DineIn')).toBe('Dine-in');
    expect(orderTypeLabel(null)).toBe('');
  });
});
