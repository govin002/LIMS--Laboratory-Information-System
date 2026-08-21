import { useEffect, useState } from 'react';
import { siteApi } from './api-settings';

/** Base URL of the API — used to build static-asset URLs for uploaded images. */
export const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export type BrandingType = 'logo' | 'letterhead' | 'footer' | 'watermark';

export interface BrandingImage {
  id: string;
  type: BrandingType;
  filename: string;
  title?: string | null;
  sortOrder?: number;
  createdAt?: string;
}

/** Public URL of an uploaded branding image (served by the backend's static assets). */
export function brandingImageUrl(filename: string): string {
  return `${API_BASE}/uploads/branding/${filename}`;
}

/**
 * Lab display name from site settings. Mirrors the fallback chain used by the
 * invoice / letterhead / email renderers so the sidebar, login page, header,
 * settings, and printed documents all resolve the same name.
 */
export function labNameFromSettings(settings: Record<string, string> | null | undefined): string {
  return (
    settings?.orgName ||
    settings?.organizationName ||
    settings?.invoice_org_name ||
    settings?.lab_name ||
    ''
  );
}

/** Pick the most recently uploaded branding image of a given type. */
export function pickBrandingImage(images: BrandingImage[], type: BrandingType): BrandingImage | undefined {
  return images
    .filter((img) => img.type === type)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
}

/**
 * Load the lab's display name + logo URL from site settings.
 * Both endpoints are public, so this works pre-login (login page) too.
 * Returns empty strings when unset/unavailable, letting callers render
 * their own fallbacks.
 */
export function useLabBranding() {
  const [labName, setLabName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await siteApi.get();
        if (!cancelled) setLabName(labNameFromSettings(data));
      } catch { /* settings unavailable — keep fallback */ }
    })();
    (async () => {
      try {
        const { data } = await siteApi.getBrandingImages();
        if (cancelled) return;
        const logo = pickBrandingImage(data || [], 'logo');
        if (logo?.filename) setLogoUrl(brandingImageUrl(logo.filename));
      } catch { /* branding unavailable — keep fallback */ }
    })();
    return () => { cancelled = true; };
  }, []);

  // setLogoUrl is exposed so callers can reset to the fallback when the
  // logo <img> fails to load (e.g. the branding file was deleted on disk).
  return { labName, logoUrl, setLogoUrl };
}
