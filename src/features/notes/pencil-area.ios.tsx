// The native view is in modules/pencil-tap.
import { requireNativeView } from 'expo';

import type { PencilAreaProps } from './pencil-area';

export const PencilArea = requireNativeView<PencilAreaProps>('PencilTap');
