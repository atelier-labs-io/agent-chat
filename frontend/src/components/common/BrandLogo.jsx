import { useBranding } from '@/context/BrandingContext';
import { useTheme } from '@/context/ThemeContext';

/**
 * Logo de marca resolvido pelo branding dinâmico (com fallback estático).
 * variant: "light" | "dark" | "icon" | "auto" (escolhe light/dark pelo tema).
 * size: altura base do slot em px — multiplicada pela escala configurada
 * no rebranding (logo_scale, 50–200%), para acomodar uploads com margens
 * ou proporções fora do ideal.
 */
export default function BrandLogo({ variant = 'auto', alt, size, style, ...props }) {
  const { appName, logos, logoScale } = useBranding();
  const { resolvedTheme } = useTheme();

  const key =
    variant === 'auto' ? (resolvedTheme === 'dark' ? 'dark' : 'light') : variant;

  const sized = size
    ? { height: `${Math.round((size * logoScale) / 100)}px`, ...style }
    : style;

  return <img src={logos[key]} alt={alt ?? appName} style={sized} {...props} />;
}
