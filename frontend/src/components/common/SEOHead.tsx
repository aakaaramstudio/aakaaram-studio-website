import React, { useEffect } from 'react';
import { useStore } from '../../context/StoreContext';

interface SEOHeadProps {
  title: string;
  description?: string;
  canonicalPath?: string;
  image?: string;
  type?: 'website' | 'product';
  structuredData?: Record<string, unknown> | Record<string, unknown>[];
}

const DEFAULT_DESCRIPTION =
  'Aakaaram Studio transforms digital designs into precision 3D-printed home décor, personalized gifts, miniatures, and custom products in Ahmedabad, India.';
const GA4_ID_REGEX = /^(G|GT|AW|UA)-[A-Za-z0-9-]+$/i;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __aakaaramGaId?: string;
  }
}

export const SEOHead: React.FC<SEOHeadProps> = ({
  title,
  description,
  canonicalPath,
  image = '/assets/images/hero-showcase.jpg',
  type = 'website',
  structuredData,
}) => {
  const { settings } = useStore();
  const seo = settings?.seo;
  const general = settings?.general;

  const resolvedDescription =
    description?.trim() || seo?.meta_description?.trim() || DEFAULT_DESCRIPTION;
  const brandName = general?.brand_name?.trim() || 'Aakaaram Studio';
  const gscToken = seo?.google_search_console_token?.trim() || '';
  const gaId = seo?.google_analytics_id?.trim() || '';

  useEffect(() => {
    document.title = title;

    const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const removeMeta = (attr: 'name' | 'property', key: string) => {
      const el = document.querySelector(`meta[${attr}="${key}"]`);
      if (el) el.remove();
    };

    const origin = window.location.origin;
    const normalizedPath = canonicalPath
      ? canonicalPath.startsWith('/')
        ? canonicalPath
        : `/${canonicalPath}`
      : '';
    const url = normalizedPath ? `${origin}${normalizedPath}` : window.location.href;
    const normalizedImg = image.startsWith('/') ? image : `/${image}`;
    const absImage = image.startsWith('http') ? image : `${origin}${normalizedImg}`;

    setMeta('name', 'description', resolvedDescription);
    setMeta('property', 'og:type', type);
    setMeta('property', 'og:site_name', brandName);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', resolvedDescription);
    setMeta('property', 'og:image', absImage);
    setMeta('property', 'og:url', url);
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', resolvedDescription);
    setMeta('name', 'twitter:image', absImage);

    if (gscToken) {
      setMeta('name', 'google-site-verification', gscToken);
    } else {
      removeMeta('name', 'google-site-verification');
    }

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = url;

    const existingScript = document.getElementById('aakaaram-jsonld');
    if (existingScript) existingScript.remove();

    const orgSchema = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: brandName,
      url: origin,
      logo: `${origin}/assets/aakaaram-logo.png`,
      email: general?.email || 'aakaaramstudio@gmail.com',
      telephone: general?.phone || '+91-91069-92275',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Ahmedabad',
        addressRegion: 'Gujarat',
        addressCountry: 'IN',
      },
      sameAs: [general?.instagram_url || 'https://www.instagram.com/aakaaram_studio/'],
    };

    const payload = structuredData
      ? Array.isArray(structuredData)
        ? [orgSchema, ...structuredData]
        : [orgSchema, structuredData]
      : orgSchema;

    const script = document.createElement('script');
    script.id = 'aakaaram-jsonld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(payload);
    document.head.appendChild(script);
  }, [
    title,
    resolvedDescription,
    canonicalPath,
    image,
    type,
    structuredData,
    brandName,
    gscToken,
    general?.email,
    general?.phone,
    general?.instagram_url,
  ]);

  useEffect(() => {
    if (!gaId || !GA4_ID_REGEX.test(gaId)) {
      return;
    }

    const existingGaScript = document.getElementById('aakaaram-ga4-src') as HTMLScriptElement | null;
    const expectedSrc = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;

    if (!existingGaScript || existingGaScript.src !== expectedSrc) {
      if (existingGaScript) existingGaScript.remove();
      const gaScript = document.createElement('script');
      gaScript.id = 'aakaaram-ga4-src';
      gaScript.async = true;
      gaScript.src = expectedSrc;
      document.head.appendChild(gaScript);
    }

    window.dataLayer = window.dataLayer || [];
    if (!window.gtag) {
      window.gtag = function gtag(...args: unknown[]) {
        window.dataLayer?.push(args);
      };
    }
    if (window.__aakaaramGaId !== gaId) {
      window.gtag('js', new Date());
      window.__aakaaramGaId = gaId;
    }
    const pagePath = canonicalPath
      ? canonicalPath.startsWith('/')
        ? canonicalPath
        : `/${canonicalPath}`
      : window.location.pathname;
    window.gtag('config', gaId, { page_path: pagePath });
  }, [gaId, canonicalPath]);

  return null;
};
