// Holds the pages of an open note. On iOS (pencil-area.ios.tsx) it also hears
// a double-tap on an Apple Pencil; Android has no such gesture.
import { View, type ViewProps } from 'react-native';

export interface PencilAreaProps extends ViewProps {
  onPencilTap: () => void;
}

export function PencilArea({ onPencilTap: _, ...props }: PencilAreaProps) {
  return <View {...props} />;
}
