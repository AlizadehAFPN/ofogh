import Svg, { Path } from 'react-native-svg';

import { CATEGORY_ICONS, UI_ICONS, type CategoryIconName, type IconName, type IconPath } from '../icons.gen';

interface Props {
  size?: number;
  color: string;
}

function Paths({ paths, size = 22, color }: Props & { paths: readonly IconPath[] }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256" pointerEvents="none">
      {paths.map(({ d, faint }) => (
        <Path key={d} d={d} fill={color} fillOpacity={faint ? 0.22 : 1} />
      ))}
    </Svg>
  );
}

export const Icon = ({ name, ...props }: Props & { name: IconName }) => <Paths paths={UI_ICONS[name]} {...props} />;

export const FALLBACK_CATEGORY_ICON: CategoryIconName = 'flag';

/** A category's own icon. An icon this version does not know shows as a flag. */
export const CategoryIcon = ({ name, ...props }: Props & { name: string }) => (
  <Paths paths={CATEGORY_ICONS[name as CategoryIconName] ?? CATEGORY_ICONS[FALLBACK_CATEGORY_ICON]} {...props} />
);
