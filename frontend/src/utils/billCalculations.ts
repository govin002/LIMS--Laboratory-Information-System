export interface BillCalculations {
  subTotal: number;
  itemDiscount: number;
  netPayable: number;
  totalReceived: number;
  balanceDue: number;
  paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID' | 'FREE';
}

export function calculateBill(
  billItems: any[],
  additionalDiscount: number,
  freeOfCost: boolean,
  cashPayment: number,
  onlinePayment: number
): BillCalculations {
  const subTotal = billItems.reduce((s, i) => s + i.price, 0);
  const itemDiscount = billItems.reduce((s, i) => s + i.discount, 0);
  const netPayable = freeOfCost ? 0 : Math.max(0, subTotal - itemDiscount - additionalDiscount);
  const totalReceived = cashPayment + onlinePayment;
  const balanceDue = Math.max(0, netPayable - totalReceived);
  
  const paymentStatus =
    freeOfCost ? 'FREE' :
    balanceDue === 0 && totalReceived > 0 ? 'PAID' :
    totalReceived > 0 ? 'PARTIAL' : 'UNPAID';

  return {
    subTotal,
    itemDiscount,
    netPayable,
    totalReceived,
    balanceDue,
    paymentStatus,
  };
}
