/** Exact approved WaCapital artwork. Keep export names for existing imports. */
const LOGO = '/brand/wacapital-original.png';

export function WaLogoFull({ height = 68, className = '' }) {
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: height * 1.4, height, overflow: 'hidden', flexShrink: 0, borderRadius: 10, background: '#110d10' }}>
      <img src={LOGO} alt="WaCapital" width="1254" height="1254" decoding="async"
        style={{ width: height * 1.4, height: height * 1.4, maxWidth: 'none', flexShrink: 0, objectFit: 'contain' }} />
    </span>
  );
}

export function WaLogoIcon({ size = 32, className = '' }) {
  return <img src="/brand/wacapital-192.png" alt="WaCapital" width={size} height={size} className={className} />;
}
export function WaLogoMark({ iconSize = 68, className = '' }) {
  return <WaLogoFull height={iconSize} className={className} />;
}
export const WaLogo = WaLogoIcon;
