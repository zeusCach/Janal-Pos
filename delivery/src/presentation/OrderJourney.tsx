import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import type { DemoStop, Order } from '../domain/delivery';
import { typography, useDeliveryTheme, type DeliveryColors } from './deliveryTheme';

const symbols = {
  back: 'M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z',
  navigation: 'M12 2 3 21l9-4 9 4L12 2z',
  home: 'm12 3-10 9h3v9h6v-6h2v6h6v-9h3L12 3z',
  phone: 'M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z',
  message: 'M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zM6 7h12v2H6V7zm0 4h8v2H6v-2z',
  arrow: 'M4 11h12.2l-5.6-5.6L12 4l8 8-8 8-1.4-1.4 5.6-5.6H4z',
};

function Symbol({ name, color }: { name: keyof typeof symbols; color: string }) {
  return <Svg width={22} height={22} viewBox="0 0 24 24" accessible={false}>
    <Path d={symbols[name]} fill={color} />
  </Svg>;
}

type Props = {
  order: Order;
  businessName?: string;
  demoStop?: DemoStop;
  step: number;
  marked: boolean;
  busy: boolean;
  error: string;
  onBack: () => void;
  onRoute?: () => void;
  onMark: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onDeliver: () => void;
};

export default function OrderJourney({
  order, businessName, demoStop, step, marked, busy, error,
  onBack, onRoute, onMark, onPrevious, onNext, onDeliver,
}: Props) {
  const { colors } = useDeliveryTheme();
  const styles = makeStyles(colors);
  const { height } = useWindowDimensions();
  const mapHeight = Math.min(300, Math.max(180, height * 0.29));
  const streets = 'M0 38H420 M0 88H420 M0 138H420 M0 188H420 M40 0V250 M94 0V250 M148 0V250 M202 0V250 M256 0V250 M310 0V250 M364 0V250';

  return <SafeAreaView style={styles.screen}>
    <Animated.View entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)} style={styles.content}>
      <View style={{ height: mapHeight }} accessible={false}>
        <Svg width="100%" height="100%" viewBox="0 0 420 250" preserveAspectRatio="xMidYMid slice">
          <Rect width={420} height={250} fill={colors.map} />
          <Rect x={55} y={102} width={24} height={22} rx={5} fill={colors.mapBlock} />
          <Rect x={270} y={151} width={26} height={23} rx={5} fill={colors.mapBlock} />
          <Path d={streets} stroke={colors.mapStreet} strokeWidth={9} fill="none" />
          {demoStop && <>
            <Path d={demoStop.route} stroke={colors.mapRoute} strokeWidth={6}
              strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <Circle cx={48} cy={158} r={11} fill={colors.surface} />
            <Circle cx={48} cy={158} r={6} fill={colors.mapRoute} />
            <Circle cx={demoStop.position[0]} cy={demoStop.position[1]} r={marked ? 14 : 10}
              fill={colors.mapPin} stroke={colors.surface} strokeWidth={4} />
          </>}
        </Svg>
        <View style={styles.mapToolbar}>
          <Pressable accessibilityRole="button" accessibilityLabel="Volver a pedidos"
            style={styles.roundButton} onPress={onBack} disabled={busy}>
            <Symbol name="back" color={colors.ink} />
          </Pressable>
          <View style={styles.status}>
            <View style={styles.statusDot} /><Text style={styles.statusText}>Pedido asignado</Text>
          </View>
          <Pressable accessibilityRole="button"
            accessibilityLabel={demoStop ? 'Marcar destino' : 'Abrir Google Maps'}
            style={styles.roundButton} disabled={busy} onPress={demoStop ? onMark : onRoute}>
            <Symbol name="navigation" color={colors.ink} />
          </Pressable>
        </View>
        <View style={styles.mapCaption}>
          <Text style={styles.captionText}>{demoStop ? 'Mapa de demostración' : 'Mapa en la app · Próximamente'}</Text>
        </View>
      </View>
      <ScrollView style={styles.sheet} contentContainerStyle={styles.sheetContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.handle} accessible={false} />
        <View style={styles.progress} accessible accessibilityLabel="Pedido asignado. Entrega pendiente.">
          <View style={[styles.progressPart, styles.progressDone]} />
          <View style={[styles.progressPart, styles.progressDone]} />
          <View style={styles.progressPart} />
        </View>
        <View style={styles.titleGroup}>
          <Text accessibilityRole="header" style={styles.title}>Llévalo al cliente</Text>
          <Text style={styles.body}>{businessName} · Pedido {order.label ?? order.id}</Text>
        </View>
        <View style={styles.customerRow}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{order.customer.trim().slice(0, 1).toUpperCase()}</Text></View>
          <View style={styles.customerInfo}>
            <Text style={styles.customerName}>{order.customer}</Text>
            <Text style={styles.small}>{order.phone || 'Cliente'}</Text>
          </View>
          <View style={styles.contacts}>
            <View style={styles.contactButtons}>
              <Pressable accessibilityRole="button" accessibilityLabel="Llamar al cliente. Próximamente"
                disabled style={[styles.roundButton, styles.contactDisabled]}>
                <Symbol name="phone" color={colors.muted} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Mensaje al cliente. Próximamente"
                disabled style={[styles.roundButton, styles.contactDisabled]}>
                <Symbol name="message" color={colors.muted} />
              </Pressable>
            </View>
            <Text style={styles.contactCaption}>Próximamente</Text>
          </View>
        </View>
        <View style={styles.addressRow}>
          <View style={styles.addressIcon}><Symbol name="home" color={colors.onAccent} /></View>
          <View style={styles.customerInfo}>
            <Text style={styles.small}>Entregar en</Text>
            <Text style={styles.address}>{order.stop.address}</Text>
          </View>
        </View>
        {order.notes ? <Text style={styles.note}>{order.notes}</Text> : null}
        {onRoute && <Pressable accessibilityRole="button" onPress={onRoute} disabled={busy} style={styles.routeButton}>
          <Symbol name="navigation" color={colors.onAccent} />
          <Text style={styles.routeText}>Navegar con Google Maps</Text>
        </Pressable>}
        <View style={styles.codePreview} accessible accessibilityLabel="Código del cliente. Próximamente.">
          <Text style={styles.codeTitle}>Pídele al cliente su código</Text>
          <View style={styles.codeSlots} accessible={false}>
            {[0, 1, 2, 3].map((i) => <View key={i} style={styles.codeDot} />)}
          </View>
          <Text style={styles.small}>Validación por código · Próximamente</Text>
        </View>
        {demoStop && <View style={styles.demoDirections}>
          <Text style={styles.small}>Ruta demo · Paso {step + 1} de {demoStop.instructions.length}</Text>
          <Text accessibilityLiveRegion="polite" style={styles.address}>{demoStop.instructions[step]}</Text>
          <View style={styles.directionControls}>
            <Pressable accessibilityRole="button" disabled={busy || step === 0} onPress={onPrevious}
              style={[styles.directionButton, step === 0 && styles.disabled]}>
              <Text style={styles.directionText}>Anterior</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={busy || step === demoStop.instructions.length - 1}
              onPress={onNext} style={[styles.directionButton, step === demoStop.instructions.length - 1 && styles.disabled]}>
              <Text style={styles.directionText}>Siguiente</Text>
            </Pressable>
          </View>
        </View>}
      </ScrollView>
      <View style={styles.footer}>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Pressable accessibilityRole="button" onPress={onDeliver} disabled={busy}
          accessibilityLabel="Confirmar entrega" accessibilityState={{ busy }}
          style={({ pressed }) => [styles.deliverButton, (busy || pressed) && styles.disabled]}>
          <View style={styles.deliverArrow}><Symbol name="arrow" color={colors.primary} /></View>
          <Text style={styles.deliverText}>{busy ? 'Confirmando…' : 'Confirmar entrega'}</Text>
        </Pressable>
      </View>
    </Animated.View>
  </SafeAreaView>;
}

function makeStyles(c: DeliveryColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.map },
    content: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center' },
    mapToolbar: { position: 'absolute', top: 12, left: 16, right: 16, flexDirection: 'row',
      alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    roundButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center',
      justifyContent: 'center', backgroundColor: c.surface },
    status: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: c.availableSurface,
      paddingHorizontal: 12, paddingVertical: 10, borderRadius: 24, flexShrink: 1 },
    statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: c.availableText },
    statusText: { ...typography.label, fontSize: 13, color: c.availableText, flexShrink: 1 },
    mapCaption: { position: 'absolute', bottom: 24, alignSelf: 'center',
      backgroundColor: c.surface, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7 },
    captionText: { ...typography.label, fontSize: 12, color: c.muted },
    sheet: { flex: 1, backgroundColor: c.surface, marginTop: -12,
      borderTopLeftRadius: 26, borderTopRightRadius: 26 },
    sheetContent: { paddingHorizontal: 20, paddingBottom: 20, gap: 12 },
    handle: { width: 34, height: 4, backgroundColor: c.border, borderRadius: 2,
      alignSelf: 'center', marginTop: 9 },
    progress: { flexDirection: 'row', gap: 5 },
    progressPart: { flex: 1, height: 4, borderRadius: 3, backgroundColor: c.border },
    progressDone: { backgroundColor: c.journeyAction },
    titleGroup: { gap: 3 },
    title: { ...typography.heading, fontSize: 24, color: c.ink, fontWeight: '800' },
    body: { ...typography.body, fontSize: 14, color: c.muted },
    small: { ...typography.label, fontWeight: '400', fontSize: 13, color: c.muted },
    customerRow: { flexDirection: 'row', alignItems: 'center', gap: 10,
      borderBottomWidth: 1, borderColor: c.border, paddingBottom: 10 },
    avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center',
      justifyContent: 'center', backgroundColor: c.soft },
    avatarText: { ...typography.label, color: c.primary },
    customerInfo: { flex: 1, gap: 2 },
    customerName: { ...typography.label, fontSize: 16, color: c.ink },
    contacts: { alignItems: 'center', gap: 2 },
    contactButtons: { flexDirection: 'row', gap: 2 },
    contactDisabled: { backgroundColor: c.background },
    contactCaption: { ...typography.label, fontWeight: '400', fontSize: 11, color: c.muted },
    addressRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
    addressIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.accent,
      alignItems: 'center', justifyContent: 'center' },
    address: { ...typography.label, fontSize: 15, lineHeight: 21, color: c.ink },
    note: { ...typography.body, fontSize: 13, lineHeight: 18, color: c.muted },
    routeButton: { minHeight: 50, borderRadius: 15, backgroundColor: c.accent,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, padding: 12 },
    routeText: { ...typography.action, color: c.onAccent, flexShrink: 1, textAlign: 'center' },
    demoDirections: { backgroundColor: c.feature, borderRadius: 16, padding: 12, gap: 6 },
    directionControls: { flexDirection: 'row', gap: 8 },
    directionButton: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14,
      borderRadius: 24, borderWidth: 1, borderColor: c.border },
    directionText: { ...typography.label, color: c.primary },
    codePreview: { alignItems: 'center', gap: 7, paddingVertical: 6 },
    codeTitle: { ...typography.body, fontSize: 15, color: c.muted, textAlign: 'center' },
    codeSlots: { width: 184, height: 52, borderRadius: 15, borderWidth: 1,
      borderColor: c.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22 },
    codeDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: c.muted },
    footer: { paddingHorizontal: 20, paddingVertical: 10, gap: 8, backgroundColor: c.surface },
    deliverButton: { minHeight: 56, borderRadius: 28, backgroundColor: c.journeyAction,
      flexDirection: 'row', alignItems: 'center', paddingHorizontal: 7, gap: 10 },
    deliverArrow: { width: 42, height: 42, borderRadius: 21, backgroundColor: c.surface,
      justifyContent: 'center', alignItems: 'center' },
    deliverText: { ...typography.action, color: c.journeyOnAction, flex: 1, textAlign: 'center', paddingRight: 42 },
    disabled: { opacity: 0.55 },
    error: { ...typography.body, color: c.error },
  });
}
