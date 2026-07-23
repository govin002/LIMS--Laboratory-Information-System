/* ─── Visual Template Builder Types ──────────────────────────── */

/** Supported element types in the visual builder */
export type TemplateElementType =
  | 'text'      // Static / dynamic text block
  | 'barcode'   // Code 128 barcode
  | 'qr'        // QR Code
  | 'table'     // Dynamic data table
  | 'image'     // Image / logo
  | 'line'      // Horizontal / vertical line
  | 'rectangle' // Colored rectangle / box
  ;

/** Text formatting options */
export interface TextFormatting {
  fontSize: number;       // in pt
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  textDecoration: 'none' | 'underline';
  textAlign: 'left' | 'center' | 'right';
  color: string;          // hex
  fontFamily: string;     // e.g. 'Arial', 'Times New Roman'
}

/** A column definition for a table element */
export interface TableColumn {
  header: string;
  width: string;           // e.g. '10%', '40px'
  dynamicField: string;    // data field for this column
  align?: 'left' | 'center' | 'right';
}

/** Every element on the canvas shares this shape */
export interface TemplateElement {
  id: string;
  type: TemplateElementType;

  // Position (mm from top-left)
  x: number;
  y: number;
  width: number;
  height: number;

  // Rotation (degrees)
  rotation?: number;

  // Content for static text / label
  content?: string;

  // Which data field to pull from (for dynamic elements)
  dynamicField?: string;

  // Text formatting (text type)
  formatting?: TextFormatting;

  // Background
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;

  // Image source (image type)
  imageSrc?: string;

  // Table-specific
  columns?: TableColumn[];

  // Line-specific
  lineDirection?: 'horizontal' | 'vertical';

  // Barcode / QR-specific
  barcodeFormat?: 'CODE128' | 'CODE39' | 'EAN13';
  qrContent?: string;       // override for QR content

  // Which columns to show in the results table (for dynamicField='resultsTable')
  resultsColumns?: {
    test?: boolean;
    result?: boolean;
    unit?: boolean;
    refRange?: boolean;
    method?: boolean;
    flag?: boolean;
    remarks?: boolean;
  };

  // Which section/block this element belongs to
  section?: 'header' | 'content' | 'footer';

  // Visibility — show only when there's data for this field
  hideWhenEmpty?: boolean;
}

/** Page size configuration */
export interface PageSize {
  width: number;   // mm
  height: number;  // mm
  label: string;   // Display name
}

/** The full template content stored in ReportTemplate.content */
export interface TemplateContent {
  pageSize: PageSize;
  elements: TemplateElement[];
}

/** Predefined page sizes */
export const PAGE_SIZES: Record<string, PageSize> = {
  A4:       { width: 210, height: 297, label: 'A4 (210×297mm)' },
  HALF_A4:  { width: 148, height: 210, label: 'Half A4 (148×210mm)' },
  A5:       { width: 148, height: 210, label: 'A5 (148×210mm)' },
  STICKER:  { width: 70,  height: 40,  label: 'Sticker (70×40mm)' },
  LARGE_STICKER: { width: 100, height: 60, label: 'Large Sticker (100×60mm)' },
};

/** Available dynamic data fields per template type */
export const DYNAMIC_FIELDS: Record<string, Array<{ value: string; label: string }>> = {
  bill: [
    { value: 'orgName', label: 'Organization Name' },
    { value: 'orgAddress', label: 'Organization Address' },
    { value: 'orgPhone', label: 'Phone Number' },
    { value: 'orgEmail', label: 'Email' },
    { value: 'panNo', label: 'PAN Number' },
    { value: 'invoiceTitle', label: 'Invoice Title' },
    { value: 'patientName', label: 'Patient Name' },
    { value: 'patientId', label: 'Patient ID' },
    { value: 'ageSex', label: 'Age / Sex' },
    { value: 'patientAddress', label: 'Patient Address' },
    { value: 'billNo', label: 'Bill Number' },
    { value: 'billDate', label: 'Bill Date' },
    { value: 'labNo', label: 'Lab Number' },
    { value: 'refDoctor', label: 'Referring Doctor' },
    { value: 'contactNo', label: 'Contact Number' },
    { value: 'barcode', label: 'Barcode (Bill No)' },
    { value: 'itemsTable', label: 'Items Table' },
    { value: 'subTotal', label: 'Sub-Total' },
    { value: 'discount', label: 'Discount' },
    { value: 'netAmount', label: 'Net Amount' },
    { value: 'totalAmount', label: 'Total Amount' },
    { value: 'amountInWords', label: 'Amount in Words' },
    { value: 'paymentMode', label: 'Payment Mode' },
    { value: 'paidAmount', label: 'Paid Amount' },
    { value: 'balance', label: 'Balance' },
    { value: 'paymentStatus', label: 'Payment Status' },
    { value: 'qrCode', label: 'QR Code' },
    { value: 'footer', label: 'Footer Text' },
  ],
  sticker: [
    { value: 'patientName', label: 'Patient Name' },
    { value: 'patientId', label: 'Patient ID' },
    { value: 'ageSex', label: 'Age / Sex' },
    { value: 'barcode', label: 'Barcode' },
    { value: 'sampleId', label: 'Sample ID' },
    { value: 'labNo', label: 'Lab Number' },
    { value: 'testName', label: 'Test Name' },
    { value: 'collectionDate', label: 'Collection Date' },
  ],
  report: [
    { value: 'orgName', label: 'Organization Name' },
    { value: 'orgAddress', label: 'Organization Address' },
    { value: 'orgPhone', label: 'Phone' },
    { value: 'orgEmail', label: 'Email' },
    { value: 'labLogo', label: 'Lab Logo' },
    { value: 'labLetterhead', label: 'Letterhead Image' },
    { value: 'patientName', label: 'Patient Name' },
    { value: 'patientId', label: 'Patient ID' },
    { value: 'ageSex', label: 'Age / Sex' },
    { value: 'patientAddress', label: 'Patient Address' },
    { value: 'refDoctor', label: 'Referring Doctor' },
    { value: 'billNo', label: 'Bill Number' },
    { value: 'labNo', label: 'Lab Number' },
    { value: 'reportNo', label: 'Report Number' },
    { value: 'reportDate', label: 'Report Date' },
    { value: 'collectedDate', label: 'Collected Date' },
    { value: 'resultsTable', label: 'Results Table' },
    { value: 'cultureAst', label: 'Culture / AST Results' },
    { value: 'normalRange', label: 'Normal Range Reference' },
    { value: 'signature1', label: 'Signature 1' },
    { value: 'signature2', label: 'Signature 2' },
    { value: 'signature3', label: 'Signature 3' },
    { value: 'signature4', label: 'Signature 4' },
    { value: 'signature5', label: 'Signature 5' },
    { value: 'sigImg1', label: 'Signature Image 1' },
    { value: 'sigImg2', label: 'Signature Image 2' },
    { value: 'sigImg3', label: 'Signature Image 3' },
    { value: 'sigImg4', label: 'Signature Image 4' },
    { value: 'sigImg5', label: 'Signature Image 5' },
    { value: 'footer', label: 'Footer Notes' },
  ],
};

/** Convert mm to pixels at a given scale */
export function mmToPx(mm: number, scale: number = 2.5): number {
  return Math.round(mm * scale);
}

/** Convert pixels to mm at a given scale */
export function pxToMm(px: number, scale: number = 2.5): number {
  return Math.round((px / scale) * 10) / 10;
}

/** Generate a short unique ID */
export function generateId(): string {
  return `el_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/** Create a default element of the given type */
export function createDefaultElement(type: TemplateElementType, x: number, y: number): TemplateElement {
  const base: TemplateElement = {
    id: generateId(),
    type,
    x,
    y,
    width: 60,
    height: 20,
    formatting: {
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'left',
      color: '#000000',
      fontFamily: 'Arial',
    },
  };

  switch (type) {
    case 'text':
      return { ...base, content: 'Text Block', width: 80, height: 20 };
    case 'barcode':
      return { ...base, content: 'Barcode', width: 80, height: 24, barcodeFormat: 'CODE128', fontSize: 0 };
    case 'qr':
      return { ...base, width: 30, height: 30 };
    case 'table':
      return {
        ...base,
        width: 180,
        height: 60,
        content: 'Table',
        columns: [
          { header: 'S.N.', width: '10%', dynamicField: 'sn', align: 'center' },
          { header: 'Description', width: '50%', dynamicField: 'description', align: 'left' },
          { header: 'Amount', width: '20%', dynamicField: 'amount', align: 'right' },
        ],
      };
    case 'image':
      return { ...base, width: 50, height: 50 };
    case 'line':
      return { ...base, width: 180, height: 2, lineDirection: 'horizontal', backgroundColor: '#000000' };
    case 'rectangle':
      return { ...base, width: 80, height: 60, backgroundColor: '#F0FDFA', borderColor: '#CCFBF1', borderWidth: 1, borderRadius: 4 };
    default:
      return base;
  }
}
