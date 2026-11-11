import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { entryColors, typography, useDeliveryTheme } from './deliveryTheme';

const mark = require('../../assets/janal-mark.png');

export function JanalMark({ large = false }: { large?: boolean }) {
  return <Image source={mark} style={[styles.mark, large && styles.markLarge]} accessible={false} />;
}

export function DeliveryWordmark({ centered = false }: { centered?: boolean }) {
  const { colors } = useDeliveryTheme();
  return <View style={[styles.wordmark, centered && styles.wordmarkCentered]}>
    <JanalMark large={centered} />
    <Text accessibilityRole={centered ? 'header' : undefined}
      style={[styles.brand, { color: centered ? entryColors.ink : colors.ink }, centered && styles.brandLarge]}>
      Janal <Text style={{ color: centered ? entryColors.primary : colors.primary }}>Delivery</Text>
    </Text>
  </View>;
}

function Scooter() {
  return <Svg width={70} height={40} viewBox="0 0 70 40">
    <Rect x={1} y={12} width={68} height={20} rx={10} fill={entryColors.ink} opacity={0.3} />
    <Rect x={8} y={16} width={54} height={8} rx={4} fill={entryColors.ink} />
    <Path d="M19 13h24l13 7-13 7H19Z" fill={entryColors.primary} />
    <Rect x={11} y={9} width={17} height={22} rx={4} fill={entryColors.parcel} />
    <Path d="M17 10v20" stroke={entryColors.parcelLine} strokeWidth={2} />
    <Circle cx={38} cy={20} r={8} fill={entryColors.lane} />
    <Path d="M35 14c5-2 9 1 10 6l-6 4Z" fill={entryColors.paper} />
    <Path d="M49 11v18" stroke={entryColors.ink} strokeWidth={4} strokeLinecap="round" />
    <Path d="M57 18h4v4h-4Z" fill={entryColors.paper} />
  </Svg>;
}

export function DispatchStreet({ ride }: { ride?: Animated.Value }) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 180 });
  const fullScreen = ride !== undefined;
  const mapHeight = fullScreen && width > 0 ? Math.max(180, height * 360 / width) : 180;
  const streetOffset = (mapHeight - 180) / 2;
  const scooterTop = height * (streetOffset + 103) / mapHeight - 20;
  const arrival = Math.max(8, width * 0.76 - 35);
  const position = ride ? ride.interpolate({ inputRange: [0, 1], outputRange: [-70, arrival] }) : arrival;
  return <View style={fullScreen ? styles.fullStreet : styles.street}
    onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
    accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
    <Svg width="100%" height="100%" viewBox={`0 0 360 ${mapHeight}`} preserveAspectRatio="none">
      <Rect width={360} height={mapHeight} fill={entryColors.ground} />
      {fullScreen && <>
        <Defs>
          <Pattern id="city-blocks" width={180} height={135} patternUnits="userSpaceOnUse">
            <Path d="M0 112h180v18H0Z M69 0h13v112H69Z" fill={entryColors.sideStreet} />
            <Rect x={11} y={23} width={44} height={61} rx={7} fill={entryColors.roof} />
            <Rect x={97} y={12} width={66} height={34} rx={6} fill={entryColors.secondRoof} />
            <Rect x={113} y={67} width={45} height={31} rx={6} fill={entryColors.roof} />
            <Circle cx={102} cy={87} r={6} fill={entryColors.treeLight} />
            <Circle cx={31} cy={97} r={5} fill={entryColors.trees} />
          </Pattern>
        </Defs>
        <Rect width={360} height={mapHeight} fill="url(#city-blocks)" />
        <Path d={`M79 0V${streetOffset + 12} M266 ${streetOffset + 168}V${mapHeight}`}
          stroke={entryColors.road} strokeWidth={28} />
      </>}
      <G y={streetOffset}>
        <Rect width={360} height={180} fill={entryColors.ground} />
        <Path d="M0 81h360v45H0Z M65 0h28v81H65Z M251 126h29v54h-29Z" fill={entryColors.road} />
        <Path d="M0 103h360M79 0v75M266 130v50" stroke={entryColors.lane} strokeWidth={1.5} strokeDasharray="7 8" />
        <Rect x={14} y={19} width={38} height={41} rx={7} fill={entryColors.roof} />
        <Rect x={23} y={26} width={20} height={13} rx={3} fill={entryColors.roofShade} />
        <Rect x={111} y={13} width={51} height={53} rx={8} fill={entryColors.secondRoof} />
        <Path d="M120 27h32v22h-32Z" fill={entryColors.secondShade} />
        <Rect x={176} y={30} width={43} height={37} rx={7} fill={entryColors.roof} />
        <Path d="M185 41h25v12h-25Z" fill={entryColors.roofShade} />
        <Rect x={300} y={140} width={46} height={31} rx={6} fill={entryColors.secondRoof} />
        <Rect x={125} y={140} width={76} height={30} rx={6} fill={entryColors.secondRoof} />
        <Path d="M133 150h59" stroke={entryColors.secondShade} strokeWidth={2} strokeDasharray="8 5" />
        <Path d="M94 84v38m5-38v38m5-38v38m5-38v38" stroke={entryColors.paper} strokeWidth={2} opacity={0.8} />
        <Path d="M256 54c0-9 7-16 16-16s16 7 16 16c0 11-16 24-16 24s-16-13-16-24Z" fill={entryColors.destination} />
        <Circle cx={272} cy={53} r={5} fill={entryColors.paper} />
        <Circle cx={329} cy={29} r={10} fill={entryColors.trees} />
        <Circle cx={316} cy={56} r={8} fill={entryColors.treeLight} />
        <Circle cx={31} cy={150} r={9} fill={entryColors.treeLight} />
        <Circle cx={54} cy={158} r={7} fill={entryColors.trees} />
      </G>
    </Svg>
    {width > 0 && <Animated.View style={[styles.scooter, { top: scooterTop, transform: [{ translateX: position }] }]}>
      <Scooter />
    </Animated.View>}
  </View>;
}

export function DeliveryIntro({ onDone }: { onDone: () => void }) {
  const [ride] = useState(() => new Animated.Value(0));
  const [logo] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let active = true;
    const fallback = setTimeout(onDone, 1700);
    const useNativeDriver = Platform.OS !== 'web';
    const sequence = Animated.sequence([
      Animated.timing(ride, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver }),
      Animated.timing(logo, { toValue: 1, duration: 220, useNativeDriver }),
      Animated.delay(310),
    ]);
    const reduceMotion = Platform.OS === 'web' && typeof window !== 'undefined'
      ? Promise.resolve(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      : AccessibilityInfo.isReduceMotionEnabled();

    void reduceMotion.then((reduce) => {
      if (!active) return;
      if (reduce) {
        onDone();
        return;
      }
      sequence.start(({ finished }) => {
        if (finished && active) onDone();
      });
    }).catch(() => { if (active) onDone(); });

    const subscription = Platform.OS === 'web' ? undefined
      : AccessibilityInfo.addEventListener('reduceMotionChanged', (reduce) => { if (reduce) onDone(); });
    return () => {
      active = false;
      clearTimeout(fallback);
      sequence.stop();
      subscription?.remove();
    };
  }, [logo, onDone, ride]);

  return <View style={styles.intro}>
    <StatusBar style="dark" />
    <DispatchStreet ride={ride} />
    <SafeAreaView style={styles.overlay} pointerEvents="box-none">
      <Animated.View style={[styles.logoPlate, { opacity: logo }]}
        importantForAccessibility="no-hide-descendants" aria-hidden>
        <DeliveryWordmark centered />
      </Animated.View>
      <Pressable accessibilityRole="button" style={styles.skip} onPress={onDone}>
        <Text style={styles.skipText}>Saltar introducción</Text>
      </Pressable>
    </SafeAreaView>
  </View>;
}

const styles = StyleSheet.create({
  intro: { flex: 1, backgroundColor: entryColors.ground },
  fullStreet: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  overlay: { flex: 1, justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
  logoPlate: { marginTop: 24, maxWidth: '100%', borderRadius: 16, backgroundColor: entryColors.paper,
    paddingVertical: 10, paddingHorizontal: 16 },
  street: { height: 180, backgroundColor: entryColors.ground, overflow: 'hidden', borderRadius: 16 },
  scooter: { position: 'absolute', left: 0 },
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  wordmarkCentered: { justifyContent: 'center' },
  mark: { width: 36, height: 36 },
  markLarge: { width: 50, height: 50 },
  brand: { ...typography.heading, flexShrink: 1 },
  brandLarge: typography.title,
  skip: { minHeight: 48, paddingHorizontal: 16, justifyContent: 'center', alignSelf: 'center',
    marginBottom: 20, backgroundColor: entryColors.paper, borderRadius: 24 },
  skipText: { color: entryColors.primary, fontWeight: '700', fontSize: 15 },
});
