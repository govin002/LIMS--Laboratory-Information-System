/* ─── Template Types (matching frontend/src/lib/templateTypes.ts) ─── */

/** Supported element types in the visual builder */
export type TemplateElementType =
  | 'text'
  | 'barcode'
  | 'qr'
  | 'table'
  | 'image'
  | 'line'
  | 'rectangle'
  | 'signature'
  | 'chart'
  ;

/** Text formatting options */
export interface TextFormatting {
  fontSize?: number;
  fontWeight?: 'normal' | 'bold';
  fontStyle?: 'normal' | 'italic';
  textDecoration?: 'none' | 'underline';
  textAlign?: 'left' | 'center' | 'right';
  color?: string;
  fontFamily?: string;
}

/** A column definition for a table element */
export interface TableColumn {
  header: string;
  width: string;
  dynamicField: string;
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

  // Chart type
  chartType?: 'gauge';

  // Line-specific
  lineDirection?: 'horizontal' | 'vertical';

  // Barcode / QR-specific
  barcodeFormat?: 'CODE128' | 'CODE39' | 'EAN13';
  qrContent?: string;

  // Which columns to show in the results table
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

  // Visibility
  hideWhenEmpty?: boolean;
  isHidden?: boolean;
}

/** Page size configuration */
export interface PageSize {
  width: number;   // mm
  height: number;  // mm
  label?: string;
}

/** The full template content stored in ReportTemplate.content */
export interface TemplateContent {
  pageSize: PageSize;
  elements: TemplateElement[];
}
