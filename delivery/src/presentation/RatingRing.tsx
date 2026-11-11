import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { typography, useDeliveryTheme } from './deliveryTheme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const circumference = 2 * Math.PI * 50;

export default function RatingRing({ rating }: { rating: number }) {
  const { colors } = useDeliveryTheme();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(withTiming(rating / 5, { duration: 700, reduceMotion: ReduceMotion.System }));
  }, [progress, rating]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.get()),
  }));

  return <View style={styles.ring} accessible accessibilityLabel={`Calificación ${rating.toFixed(1)} de 5`}>
    <Svg width={120} height={120} viewBox="0 0 120 120">
      <Circle cx={60} cy={60} r={50} stroke={colors.border} strokeWidth={8} fill="none" />
      <AnimatedCircle cx={60} cy={60} r={50} fill="none" stroke={colors.mapRoute}
        strokeWidth={8} strokeLinecap="round" strokeDasharray={[circumference, circumference]}
        rotation={-90} originX={60} originY={60} animatedProps={animatedProps} />
    </Svg>
    <View style={styles.rating}>
      <Text style={[typography.heading, { color: colors.ink }]}>{rating.toFixed(1)}/5</Text>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  ring: { width: 120, height: 120 },
  rating: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center' },
});
