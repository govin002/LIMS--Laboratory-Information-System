# 🎨 Visual Template Builder — Tomorrow's TODO

> **Date:** July 14, 2026
> **Status:** Planned for next session

---

## 🚩 The Problem

Currently the **Invoice Setup**, **Sticker/Template**, and **Lab Report** all use either:
- **Text fields** (InvoiceSettings.tsx) — can't position or style elements
- **Raw JSON editing** (TemplateSettings.tsx) — user has to write JSON manually

Users want a **visual drag-and-drop builder** where they can freely place items on a canvas.

---

## 🎯 What the User Wants

### 1. Visual Treeboard/Canvas Builder
A drag-and-drop interface where you can:
- **Drag elements** from a sidebar onto a canvas
- **Freely position** them (x, y coordinates)
- **Resize** them (width, height)
- **Edit content** inline or via properties panel
- **Reorder** layers (front/back)

### 2. Rich Text Formatting
For each text element, user can:
- **Bold / Italic / Underline**
- **Increase / decrease font size**
- **Font family / color**
- **Text alignment** (left, center, right)

### 3. Element Types per Template

#### Invoice Elements
| Element | Description | Dynamic Data |
|---------|-------------|--------------|
| Organization Logo | Image upload | Static |
| Organization Name | Text block | From site settings |
| Organization Address | Text block | From site settings |
| Phone / Email | Text block | From site settings |
| PAN Number | Text block | From site settings |
| Invoice Title | "TAX INVOICE" text | Static or settings |
| Patient Info Block | Name, ID, Age/Sex, Address | From bill data |
| Bill Meta Block | Bill No, Date, Lab No | From bill data |
| Ref Doctor | Text | From bill data |
| Barcode (Code 128) | Scannable barcode | From bill/billItem data |
| Items Table | Dynamic table with columns | From bill items |
| Totals Section | Sub-total, Discount, Net, Total | Calculated from items |
| Payment Info | Mode, Amount, Balance, Status | From payments |
| QR Code | QR placeholder | From bill data |
| Doctor Signature | Placeholder line | Static |
| Footer Text | Customizable note | From site settings |

#### Sticker Elements (Code 128 Barcode)
| Element | Description |
|---------|-------------|
| Patient Name | Text |
| Patient ID | Text |
| Age / Sex | Text |
| Barcode (Code 128) | Machine-readable barcode |
| Sample ID | Text |
| Lab No | Text |
| Test Name | Text |
| Collection Date | Text |

#### Lab Report Elements
| Element | Description |
|---------|-------------|
| Organization Logo | Image |
| Organization Name/Address | Text |
| Patient Details | Name, ID, Age/Sex |
| Ref Doctor | Text |
| Lab No / Report No | Text |
| Results Table | Dynamic test results with parameters |
| Culture / AST Results | Microbiology section |
| Normal Range Reference | Text |
| Signature Blocks | Multiple signature lines |
| Footer Notes | Disclaimer text |

---

## 🛠 Implementation Plan

### Step 1: Install a Drag-and-Drop Library
```
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```
(Or use `react-beautiful-dnd` or `react-grid-layout`)

### Step 2: Create Visual Builder Component
New file: `frontend/src/components/TemplateBuilder.tsx`

- **Canvas**: A4/Half-page sized area representing the paper
- **Sidebar**: List of available element types users can drag
- **Elements on canvas**: Draggable, resizable blocks
- **Properties Panel**: Opens when clicking an element — font size, bold, color, content, etc.

### Step 3: Store Template Data
Template data structure stored in `ReportTemplate.content` (JSON):

```json
{
  "pageSize": { "width": 210, "height": 297 },
  "elements": [
    {
      "id": "uuid-1",
      "type": "text",
      "x": 15,
      "y": 15,
      "width": 130,
      "height": 10,
      "content": "Organization Name",
      "dynamicField": "orgName",
      "fontSize": 24,
      "fontWeight": "bold",
      "textAlign": "left",
      "color": "#000000"
    },
    {
      "id": "uuid-2",
      "type": "barcode",
      "x": 5,
      "y": 20,
      "width": 60,
      "height": 15,
      "format": "CODE128",
      "dynamicField": "patientId"
    },
    {
      "id": "uuid-3",
      "type": "table",
      "x": 15,
      "y": 75,
      "width": 180,
      "height": 110,
      "dynamicField": "itemsTable",
      "columns": [
        { "header": "S.N.", "width": "5%", "dynamicField": "sn" },
        { "header": "Test Name", "width": "40%", "dynamicField": "name" },
        { "header": "Rate", "width": "15%", "dynamicField": "rate" },
        { "header": "Amount", "width": "20%", "dynamicField": "amount" }
      ]
    }
  ]
}
```

### Step 4: Update TemplateSettings.tsx
Replace the current JSON text field with the `TemplateBuilder` component:
- When creating/editing a template, show the visual builder
- Save the element layout as `ReportTemplate.content`

### Step 5: Replace InvoiceSettings.tsx
The current header/footer text fields + column headers should become presets in the visual builder. Or keep the simple text fields AND offer the builder for advanced users.

### Step 6: Render from Template Data
The `InvoicePreview.tsx` and report/sticker renderers should read from the template data:
- Loop through `elements` array
- Render each element at its position with its style
- Replace `dynamicField` references with actual data

---

## 📁 Files That Need Changes

| File | What to Change |
|------|----------------|
| `frontend/src/components/TemplateBuilder.tsx` | **NEW** — Drag-and-drop canvas builder |
| `frontend/src/pages/settings/TemplateSettings.tsx` | Replace JSON field with TemplateBuilder |
| `frontend/src/pages/settings/InvoiceSettings.tsx` | Replace/add TemplateBuilder for invoice |
| `frontend/src/components/InvoicePreview.tsx` | Render from template elements data |
| `frontend/src/components/StickerPreview.tsx` | **NEW** — Sticker from template data |
| `frontend/src/components/ReportPreview.tsx` | **NEW** — Report from template data |
| `backend/prisma/schema.prisma` | Maybe add elementTypes or rich content fields |

---

## 📦 Dependencies to Install
```
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```
Or evaluate alternatives:
- `react-grid-layout` — grid-based, not free-form
- `react-moveable` — for resizing + dragging
- `craft.js` — full page builder framework

---

## 🧪 Testing
1. Drag elements onto canvas
2. Position them freely
3. Edit font size, bold, etc.
4. Save template
5. Generate invoice/sticker/report from template
6. Print full page and half page
