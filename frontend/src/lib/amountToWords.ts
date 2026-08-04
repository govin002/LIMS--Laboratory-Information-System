/**
 * Convert a numeric amount to words in Indian numbering system (lakh, crore).
 * Example: 1250.50 → "Rupees One Thousand Two Hundred Fifty and Fifty Paisa Only"
 */
export function amountToWords(amount: number): string {
  if (amount === 0) return 'Rupees Zero Only';

  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);

  const rupees = Math.floor(absAmount);
  const paisa = Math.round((absAmount - rupees) * 100);

  const rupeesInWords = convertNumberToWords(rupees);
  const paisaPart = paisa > 0
    ? ` and ${convertNumberToWords(paisa)} Paisa`
    : '';

  const prefix = isNegative ? 'Negative ' : '';
  return `${prefix}Rupees ${rupeesInWords}${paisaPart} Only`;
}

// ─── Number-to-words helpers (Indian numbering system) ──────────

const ones = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];

const tens = [
  '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety',
];

function convertNumberToWords(num: number): string {
  if (num === 0) return '';

  const crore = Math.floor(num / 10_000_000);
  const lakh = Math.floor((num % 10_000_000) / 100_000);
  const thousand = Math.floor((num % 100_000) / 1_000);
  const hundred = Math.floor((num % 1_000) / 100);
  const remainder = num % 100;

  const parts: string[] = [];

  if (crore > 0) parts.push(`${convertNumberToWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${convertUnder100(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${convertUnder100(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${convertUnder100(hundred)} Hundred`);
  if (remainder > 0) parts.push(convertUnder100(remainder));

  return parts.join(' ');
}

function convertUnder100(num: number): string {
  if (num < 20) return ones[num];
  const ten = Math.floor(num / 10);
  const one = num % 10;
  return one > 0 ? `${tens[ten]} ${ones[one]}` : tens[ten];
}
