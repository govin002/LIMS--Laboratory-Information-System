import type { Template } from '@pdfme/common';

export const DEFAULT_STICKER_TEMPLATE: Template = {
  basePdf: {
    width: 70, // 70mm
    height: 40, // 40mm
    padding: [0, 0, 0, 0],
  },
  schemas: [
    [
      {
        name: 'patientName',
        type: 'text',
        position: { x: 5, y: 5 },
        width: 60,
        height: 7,
        fontSize: 12,
        content: 'JOHN DOE'
      },
      {
        name: 'patientId',
        type: 'text',
        position: { x: 5, y: 13 },
        width: 30,
        height: 5,
        fontSize: 10,
        content: 'PT-1001'
      },
      {
        name: 'ageSex',
        type: 'text',
        position: { x: 35, y: 13 },
        width: 30,
        height: 5,
        fontSize: 10,
        content: '25Y / M'
      },
      {
        name: 'barcode',
        type: 'barcode',
        position: { x: 5, y: 20 },
        width: 60,
        height: 15,
        content: 'PT-1001'
      },
      {
        name: 'sampleId',
        type: 'text',
        position: { x: 5, y: 36 },
        width: 60,
        height: 4,
        fontSize: 8,
        content: 'SID: 2024-05-09-001'
      }
    ]
  ],
};

export const DEFAULT_INVOICE_TEMPLATE: Template = {
  basePdf: { 
    width: 210, 
    height: 297,
    padding: [10, 10, 10, 10]
  }, // A4
  schemas: [[]]
};

export const DEFAULT_REPORT_TEMPLATE: Template = {
  basePdf: {
    width: 210,
    height: 297,
    padding: [15, 15, 15, 15]
  },
  schemas: [
    [
      {
        name: 'orgName',
        type: 'text',
        position: { x: 15, y: 15 },
        width: 130,
        height: 10,
        fontSize: 24,
        content: 'ORGANIZATION NAME'
      },
      {
        name: 'orgAddress',
        type: 'text',
        position: { x: 15, y: 26 },
        width: 130,
        height: 5,
        fontSize: 10,
        content: 'Address Line 1, City, Country'
      },
      {
        name: 'patientName',
        type: 'text',
        position: { x: 15, y: 45 },
        width: 90,
        height: 6,
        fontSize: 11,
        content: 'Patient Name'
      },
      {
        name: 'patientId',
        type: 'text',
        position: { x: 110, y: 45 },
        width: 80,
        height: 6,
        fontSize: 11,
        content: 'Patient ID'
      },
      {
        name: 'ageSex',
        type: 'text',
        position: { x: 15, y: 53 },
        width: 40,
        height: 6,
        fontSize: 10,
        content: 'Age / Sex'
      },
      {
        name: 'labNo',
        type: 'text',
        position: { x: 60, y: 53 },
        width: 40,
        height: 6,
        fontSize: 10,
        content: 'Lab Number'
      },
      {
        name: 'refDoctor',
        type: 'text',
        position: { x: 110, y: 53 },
        width: 80,
        height: 6,
        fontSize: 10,
        content: 'Referring Doctor'
      },
      {
        name: 'collectedDate',
        type: 'text',
        position: { x: 15, y: 61 },
        width: 80,
        height: 5,
        fontSize: 9,
        content: 'Collected: DD-MM-YYYY'
      },
      {
        name: 'printedDate',
        type: 'text',
        position: { x: 110, y: 61 },
        width: 80,
        height: 5,
        fontSize: 9,
        content: 'Printed: DD-MM-YYYY'
      },
      {
        name: 'resultsTable',
        type: 'text', // Placeholder for results
        position: { x: 15, y: 75 },
        width: 180,
        height: 110,
        fontSize: 10,
        content: '[DYNAMIC RESULTS TABLE ZONE]'
      },
      {
        name: 'sig1',
        type: 'text',
        position: { x: 15, y: 200 },
        width: 50,
        height: 10,
        fontSize: 10,
        content: 'Signature 1'
      },
      {
        name: 'sig2',
        type: 'text',
        position: { x: 80, y: 200 },
        width: 50,
        height: 10,
        fontSize: 10,
        content: 'Signature 2'
      },
      {
        name: 'sig3',
        type: 'text',
        position: { x: 145, y: 200 },
        width: 50,
        height: 10,
        fontSize: 10,
        content: 'Signature 3'
      },
      {
        name: 'sig4',
        type: 'text',
        position: { x: 15, y: 220 },
        width: 50,
        height: 10,
        fontSize: 10,
        content: 'Signature 4'
      },
      {
        name: 'sig5',
        type: 'text',
        position: { x: 80, y: 220 },
        width: 50,
        height: 10,
        fontSize: 10,
        content: 'Signature 5'
      },
      {
        name: 'footer',
        type: 'text',
        position: { x: 15, y: 260 },
        width: 180,
        height: 10,
        fontSize: 8,
        content: 'Report Footer Notes and Declarations'
      }
    ]
  ]
};
