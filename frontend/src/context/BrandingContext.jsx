import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import {
  applyBrandCss,
  deriveBrandCss,
  readBrandingCache,
  writeBrandingCache,
} from '@/lib/branding';
import { apiService, API_BASE_URL } from '@/services/api';

// Defaults estáticos — usados quando não há branding configurado no backend
import LogoLight from '@/assets/logo-light.png';
import LogoDark from '@/assets/logo-dark.png';
import Icon from '@/assets/icon.svg';

const DEFAULT_APP_NAME = 'Agent Chat';
const DEFAULT_FAVICON = '/icon.svg';
const DEFAULT_THEME_COLOR = '#6366f1';

const BrandingContext = createContext(null);

const absolute = (url) => (url ? `${API_BASE_URL}${url}` : null);

/** Aplica (ou restaura, com null) o branding no documento: CSS vars, título,
 *  favicon e theme-color. O <style> injetado sobrepõe os tokens do global.css. */
function applyDocumentBranding(branding) {
  applyBrandCss(branding?.css || '');
  document.title = branding?.appName || DEFAULT_APP_NAME;

  const faviconHref = branding?.assets?.favicon || DEFAULT_FAVICON;
  document
    .querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')
    .forEach((link) => link.setAttribute('href', faviconHref));

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute(
      'content',
      branding?.colors?.primary || DEFAULT_THEME_COLOR
    );
  }
}

export function BrandingProvider({ children }) {
  // Inicia com o cache local (já aplicado pelo script inline do index.html)
  const [branding, setBranding] = useState(readBrandingCache);

  useEffect(() => {
    let cancelled = false;

    apiService.branding
      .get()
      .then(({ data }) => {
        if (cancelled) return;

        if (!data.configured) {
          writeBrandingCache(null);
          setBranding(null);
          applyDocumentBranding(null);
          return;
        }

        const next = {
          appName: data.app_name || null,
          colors: data.colors,
          logoScale: data.logo_scale || 100,
          css: deriveBrandCss(data.colors?.primary, data.colors?.secondary),
          assets: {
            logo_light: absolute(data.assets?.logo_light),
            logo_dark: absolute(data.assets?.logo_dark),
            icon: absolute(data.assets?.icon),
            favicon: absolute(data.assets?.favicon),
          },
          version: data.assets?.version || 0,
        };

        writeBrandingCache(next);
        // Aplicar SEMPRE, mesmo com versão igual à do cache: a tag anti-flash
        // do index.html é injetada antes dos estilos do Vite e o CSS em cache
        // pode estar em um formato antigo — reaplicar corrige posição e conteúdo.
        applyDocumentBranding(next);
        setBranding((current) =>
          current?.version === next.version ? current : next
        );
      })
      .catch(() => {
        // Backend indisponível — mantém o cache/defaults já aplicados
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(
    () => ({
      configured: Boolean(branding),
      appName: branding?.appName || DEFAULT_APP_NAME,
      logoScale: branding?.logoScale || 100,
      logos: {
        light: branding?.assets?.logo_light || LogoLight,
        dark: branding?.assets?.logo_dark || LogoDark,
        icon: branding?.assets?.icon || Icon,
      },
    }),
    [branding]
  );

  return (
    <BrandingContext.Provider value={value}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  const context = useContext(BrandingContext);
  if (!context) {
    throw new Error('useBranding must be used within a BrandingProvider');
  }
  return context;
}
