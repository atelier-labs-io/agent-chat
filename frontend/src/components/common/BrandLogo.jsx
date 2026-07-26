import { useBranding } from '@/context/BrandingContext';
import { useTheme } from '@/context/ThemeContext';

/**
 * Logo de marca resolvido pelo branding dinâmico (com fallback estático).
 * variant: "light" | "dark" | "icon" | "auto" (escolhe light/dark pelo tema).
 */
export default function BrandLogo({ variant = 'auto', alt, ...props }) {
  const { appName, logos } = useBranding();
  const { resolvedTheme } = useTheme();

  const key =
    variant === 'auto' ? (resolvedTheme === 'dark' ? 'dark' : 'light') : variant;

  return <img src={logos[key]} alt={alt ?? appName} {...props} />;
}
