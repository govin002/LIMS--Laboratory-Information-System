import React from 'react';
import TextFieldsIcon from '@mui/icons-material/TextFields';
import ViewAgendaIcon from '@mui/icons-material/ViewAgenda';
import GridOnIcon from '@mui/icons-material/GridOn';
import ImageIcon from '@mui/icons-material/Image';
import HorizontalRuleIcon from '@mui/icons-material/HorizontalRule';
import CropSquareIcon from '@mui/icons-material/CropSquare';
import QrCodeIcon from '@mui/icons-material/QrCode';

import type { TemplateElementType } from '../../lib/templateTypes';

/** Pixels per mm — shared across all template-builder components */
export const SCALE = 2.5;

/** Sidebar palette items — element types users can drag onto the canvas */
export interface SidebarItem {
  type: TemplateElementType;
  label: string;
  icon: React.ReactNode;
}

export const SIDEBAR_ITEMS: SidebarItem[] = [
  { type: 'text',      label: 'Text',         icon: <TextFieldsIcon fontSize="small" /> },
  { type: 'barcode',   label: 'Barcode',      icon: <ViewAgendaIcon fontSize="small" /> },
  { type: 'qr',        label: 'QR Code',      icon: <QrCodeIcon fontSize="small" /> },
  { type: 'table',     label: 'Table',        icon: <GridOnIcon fontSize="small" /> },
  { type: 'image',     label: 'Image',        icon: <ImageIcon fontSize="small" /> },
  { type: 'line',      label: 'Line',         icon: <HorizontalRuleIcon fontSize="small" /> },
  { type: 'rectangle', label: 'Rectangle',    icon: <CropSquareIcon fontSize="small" /> },
];
