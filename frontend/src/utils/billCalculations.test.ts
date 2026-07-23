import { describe, it, expect } from 'vitest';
import { calculateBill } from './billCalculations';

describe('calculateBill', () => {
  const sampleItems = [
    { id: '1', price: 500, discount: 50, net: 450 },
    { id: '2', price: 300, discount: 0, net: 300 },
    { id: '3', price: 200, discount: 200, net: 0 },
  ];

  it('calculates subTotal, itemDiscount correctly', () => {
    const result = calculateBill(sampleItems, 0, false, 0, 0);
    expect(result.subTotal).toBe(1000);       // 500 + 300 + 200
    expect(result.itemDiscount).toBe(250);     // 50 + 0 + 200
  });

  it('calculates netPayable = subTotal - itemDiscount - additionalDiscount', () => {
    const result = calculateBill(sampleItems, 50, false, 0, 0);
    expect(result.netPayable).toBe(700);       // 1000 - 250 - 50
  });

  it('clamps netPayable to 0 when discounts exceed total', () => {
    const result = calculateBill(sampleItems, 2000, false, 0, 0);
    expect(result.netPayable).toBe(0);
  });

  it('sets netPayable to 0 when freeOfCost is true', () => {
    const result = calculateBill(sampleItems, 0, true, 0, 0);
    expect(result.netPayable).toBe(0);
  });

  it('calculates totalReceived as cash + online', () => {
    const result = calculateBill(sampleItems, 0, false, 400, 300);
    expect(result.totalReceived).toBe(700);
  });

  it('calculates balanceDue correctly', () => {
    const result = calculateBill(sampleItems, 0, false, 200, 100);
    // netPayable = 1000 - 250 = 750, totalReceived = 300, balanceDue = 450
    expect(result.balanceDue).toBe(450);
  });

  it('balanceDue is 0 when fully paid', () => {
    const result = calculateBill(sampleItems, 0, false, 750, 0);
    expect(result.balanceDue).toBe(0);
  });

  it('balanceDue clamps to 0 (no negative balance)', () => {
    const result = calculateBill(sampleItems, 0, false, 1000, 0);
    expect(result.balanceDue).toBe(0);
  });

  describe('paymentStatus', () => {
    it('returns FREE when freeOfCost is true', () => {
      const result = calculateBill(sampleItems, 0, true, 0, 0);
      expect(result.paymentStatus).toBe('FREE');
    });

    it('returns UNPAID when netPayable is 0 and no payment', () => {
      const freeItems = [{ id: '1', price: 0, discount: 0, net: 0 }];
      const result = calculateBill(freeItems, 0, false, 0, 0);
      expect(result.paymentStatus).toBe('UNPAID');
    });

    it('returns PAID when balance is 0', () => {
      const result = calculateBill(sampleItems, 0, false, 750, 0);
      expect(result.paymentStatus).toBe('PAID');
    });

    it('returns PARTIAL when partially paid', () => {
      const result = calculateBill(sampleItems, 0, false, 400, 0);
      expect(result.paymentStatus).toBe('PARTIAL');
    });

    it('returns UNPAID when no payment received', () => {
      const result = calculateBill(sampleItems, 0, false, 0, 0);
      expect(result.paymentStatus).toBe('UNPAID');
    });
  });

  it('handles empty items list silently', () => {
    const result = calculateBill([], 0, false, 0, 0);
    expect(result.subTotal).toBe(0);
    expect(result.itemDiscount).toBe(0);
    expect(result.netPayable).toBe(0);
    expect(result.balanceDue).toBe(0);
    expect(result.paymentStatus).toBe('UNPAID');
  });
});
