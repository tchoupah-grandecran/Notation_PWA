const MASK = 'linear-gradient(to bottom, #000 0%, #000 45%, transparent 100%)';

export function StatusBarBlur() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0"
      style={{
        zIndex: 60,
        height: 'calc(env(safe-area-inset-top, 0px) + 5px)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        maskImage: MASK,
        WebkitMaskImage: MASK,
      }}
    />
  );
}