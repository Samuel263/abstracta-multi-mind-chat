import Iridescence from './Iridescence';

export type HomeLogoVariant = 'metal' | 'iridescence';

export function pickHomeLogoVariant(random: () => number = Math.random): HomeLogoVariant {
  return random() < 0.5 ? 'iridescence' : 'metal';
}

interface BiteMarkProps {
  onUnsupported?: () => void;
}

export default function BiteMark({ onUnsupported }: BiteMarkProps) {
  return (
    <div
      className="home-logo-iridescence"
      aria-hidden="true"
      style={{
        width: '100%',
        height: '100%',
        background: '#0c0b10',
        WebkitMaskImage: 'url(/logo-mask.svg)',
        maskImage: 'url(/logo-mask.svg)',
        WebkitMaskSize: '100% 100%',
        maskSize: '100% 100%',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
      }}
    >
      <Iridescence {...(onUnsupported ? { onUnsupported } : {})} />
    </div>
  );
}
