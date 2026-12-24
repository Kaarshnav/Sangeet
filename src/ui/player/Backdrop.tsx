import { useEffect, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { fileUrl } from '../../domain/paths';
import { coverTint } from '../../domain/services/home';

/** Crossfade length when the song changes (E04-REQ-48). */
export const CROSSFADE_MS = 400;
const BLUR_RADIUS = 40;
/** Dark layer that keeps white text at 4.5:1 over light covers. */
const SCRIM = 'rgba(0, 0, 0, 0.45)';

const uri = (artPath: string) =>
  artPath.startsWith('file://') ? artPath : fileUrl(artPath);

function Layer({ artPath }: { artPath: string }) {
  const tint = coverTint(artPath);
  return (
    <>
      <Image
        testID="backdrop-image"
        accessible={false}
        source={{ uri: uri(artPath) }}
        blurRadius={BLUR_RADIUS}
        style={StyleSheet.absoluteFill}
      />
      {tint ? (
        <View
          testID="backdrop-wash"
          style={[StyleSheet.absoluteFill, { backgroundColor: tint }]}
        />
      ) : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM }]} />
    </>
  );
}

/**
 * Blurred cover, a color wash and a scrim behind the player. A new cover
 * fades in over the old one; with Reduce Motion it just swaps (E04-REQ-48, 49).
 * Without art nothing is drawn and the screen color shows (the no-art state).
 */
export function Backdrop({
  artPath,
  reduceMotion,
}: {
  artPath: string | null;
  reduceMotion: boolean;
}) {
  const [shown, setShown] = useState(artPath);
  const [previous, setPrevious] = useState<string | null>(null);
  const shownRef = useRef(artPath);
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (artPath === shownRef.current) {
      return;
    }
    const old = shownRef.current;
    shownRef.current = artPath;
    setShown(artPath);
    if (reduceMotion) {
      opacity.setValue(1);
      setPrevious(null);
      return;
    }
    // A song without art fades the old cover out; one with art fades in over it.
    setPrevious(old);
    opacity.setValue(0);
    const fade = Animated.timing(opacity, {
      toValue: 1,
      duration: CROSSFADE_MS,
      useNativeDriver: true,
    });
    fade.start(({ finished }) => {
      if (finished) {
        setPrevious(null);
      }
    });
    return () => {
      fade.stop();
      opacity.setValue(1);
    };
  }, [artPath, reduceMotion, opacity]);

  const fadeOut = opacity.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });

  return (
    <View
      testID="np-backdrop"
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      {previous ? (
        <Animated.View
          testID="np-backdrop-prev"
          style={[StyleSheet.absoluteFill, shown ? null : { opacity: fadeOut }]}
        >
          <Layer artPath={previous} />
        </Animated.View>
      ) : null}
      {shown ? (
        <Animated.View
          testID="np-backdrop-current"
          style={[StyleSheet.absoluteFill, { opacity }]}
        >
          <Layer artPath={shown} />
        </Animated.View>
      ) : null}
    </View>
  );
}
