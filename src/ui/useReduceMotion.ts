import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Follows the iOS Reduce Motion setting; false until it is known. */
export function useReduceMotion(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then(
      v => live && setOn(v),
      () => {},
    );
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', v =>
      setOn(v),
    );
    return () => {
      live = false;
      sub?.remove();
    };
  }, []);
  return on;
}
