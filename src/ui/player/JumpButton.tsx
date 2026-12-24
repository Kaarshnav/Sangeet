import type { ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

export type JumpDirection = 'forward' | 'back';

export const JUMP_LABEL = {
  forward: 'Skip forward 30 seconds',
  back: 'Skip back 30 seconds',
} as const;

interface Props {
  testID: string;
  label: string;
  direction: JumpDirection;
  /** Tap: next or previous song. */
  onPress: () => void;
  /** Long press and the VoiceOver action: one 30 s jump, never also a song change. */
  onJump: (d: JumpDirection) => void;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  children: ReactNode;
}

/** Next or Previous: tap changes song, long press jumps 30 s (E04-REQ-31, 32, 34, 37, 38). */
export function JumpButton({
  testID,
  label,
  direction,
  onPress,
  onJump,
  style,
  disabled,
  children,
}: Props) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      accessibilityActions={[{ name: 'jump', label: JUMP_LABEL[direction] }]}
      onAccessibilityAction={e => {
        if (e.nativeEvent.actionName === 'jump') {
          onJump(direction);
        }
      }}
      disabled={disabled}
      delayLongPress={400}
      onPress={onPress}
      onLongPress={() => onJump(direction)}
      style={style}
    >
      {children}
    </Pressable>
  );
}
