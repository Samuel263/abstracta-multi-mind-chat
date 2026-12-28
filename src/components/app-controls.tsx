import type { ComponentProps } from 'react';
import { useLightTheme } from '@/hooks/use-light-theme';
import RubberSegment from './RubberSegment';
import SquishSwitch from './SquishSwitch';

/** Selector segmentado de la app (RubberSegment) en claro y oscuro. */
export function Segmented(props: Pick<ComponentProps<typeof RubberSegment>, 'items' | 'value' | 'onChange' | 'aria-label'>) {
  const colors = useLightTheme()
    ? { trackColor: '#ececee', thumbColor: '#18181b', textColor: '#18181b', activeTextColor: '#fafafa' }
    : { trackColor: '#1c1c1e', thumbColor: '#fafafa', textColor: '#fafafa', activeTextColor: '#18181b' };
  return (
    <RubberSegment {...props} {...colors} size="md" radius={13} inset={4} equalSlots stretch={100} squash={3} speed={1} glide={75} draggable />
  );
}

/** Interruptor de la app (SquishSwitch) en claro y oscuro. */
export function Switch(props: Pick<ComponentProps<typeof SquishSwitch>, 'checked' | 'onChange' | 'id' | 'ariaLabel' | 'disabled'>) {
  const colors = useLightTheme()
    ? { trackColor: '#e4e4e7', trackOnColor: '#18181b', thumbColor: '#ffffff', thumbOnColor: '#ffffff' }
    : { trackColor: '#252528', trackOnColor: '#f5f5f5', thumbColor: '#acacaf', thumbOnColor: '#252528' };
  return (
    <SquishSwitch {...props} {...colors} width={76} height={38} radius={19} speed={50} stretch={36} hoverScale={1.035} colorDuration={320} />
  );
}
