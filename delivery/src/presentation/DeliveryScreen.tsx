import { useCallback, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import type { Courier, DeliveryData } from '../application/gateway';
import { rewardPoints, type DemoStop } from '../domain/delivery';
import { createDemoGateway } from '../infrastructure/demo';
import { openDeliveryRoute } from '../infrastructure/googleMaps';
import { createSupabaseGateway } from '../infrastructure/supabase';
import { DeliveryIntro, JanalMark } from './DeliveryIntro';
import LoginScreen from './LoginScreen';
import RatingRing from './RatingRing';
import { typography, useDeliveryTheme, type DeliveryColors } from './deliveryTheme';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const isDemo = !supabaseUrl || !supabaseKey;

const icons = {
  orders: 'M20 6h-2V4H6v2H4v14h16V6zM8 6h8v2H8V6zm0 5h8v2H8v-2zm0 4h6v2H8v-2z',
  business: 'M3 4h18v2H3V4zm0 4h18l1 5h-2v7h-9v-5H7v5H4v-7H2l1-5zm11 7v3h4v-3h-4z',
  rewards: 'M12 17.3 18.2 21l-1.6-7L22 9.3l-7.2-.6L12 2 9.2 8.7 2 9.3 7.4 14l-1.6 7z',
  back: 'M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z',
  arrow: 'M4 11h12.2l-5.6-5.6L12 4l8 8-8 8-1.4-1.4 5.6-5.6H4z',
  pin: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 10a3 3 0 1 1 0-6 3 3 0 0 1 0 6z',
  route: 'M12 2 3 21l9-4 9 4L12 2z',
  check: 'm9 16.17-4.17-4.17L3.41 13.41 9 19 21 7l-1.41-1.41z',
  refresh: 'M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.93 9h-2.02A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4z',
};

function Icon({ name, color }: { name: keyof typeof icons; color?: string }) {
  const { colors } = useDeliveryTheme();
  return <Svg width={22} height={22} viewBox="0 0 24 24" accessible={false}>
    <Path d={icons[name]} fill={color ?? colors.primary} />
  </Svg>;
}

function Button({ label, onPress, secondary, disabled, icon }: {
  label: string; onPress: () => void; secondary?: boolean; disabled?: boolean; icon?: keyof typeof icons;
}) {
  const { colors } = useDeliveryTheme();
  const styles = makeStyles(colors);
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
    style={({ pressed }) => [styles.button, secondary && styles.outline,
      (pressed || disabled) && styles.dimmed]}>
    {!secondary && <LinearGradient colors={[colors.accent, colors.accentEnd]}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
    {icon && <Icon name={icon} color={secondary ? colors.ink : colors.onAccent} />}
    <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{label}</Text>
  </Pressable>;
}

function RouteMap({ stop, marked }: { stop: DemoStop; marked: boolean }) {
  const { colors } = useDeliveryTheme();
  const styles = makeStyles(colors);
  const [x, y] = stop.position;
  const streets = 'M0 34H360 M0 74H360 M0 118H360 M0 158H360 M0 194H360 M48 0V224 M90 0V224 M124 0V224 M187 0V224 M235 0V224 M272 0V224 M322 0V224';
  return <View style={styles.map} accessible accessibilityLabel={`Mapa esquemático hacia ${stop.address}`}>
    <Svg width="100%" height={184} viewBox="0 0 360 224" preserveAspectRatio="xMidYMid slice">
      <Rect width={360} height={224} fill={colors.map} />
      <Rect x={135} y={84} width={41} height={23} rx={4} fill={colors.mapBlock} />
      <Rect x={281} y={128} width={32} height={20} rx={4} fill={colors.mapBlock} />
      <Path d={streets} fill="none" stroke={colors.mapStreet} strokeWidth={8} />
      <Path d={stop.route} fill="none" stroke={colors.mapRoute} strokeWidth={6} strokeLinejoin="round" />
      <Circle cx={48} cy={158} r={7} fill={colors.mapRoute} stroke={colors.surface} strokeWidth={3} />
      <Circle cx={x} cy={y} r={marked ? 12 : 8} fill={colors.mapPin} stroke={colors.surface} strokeWidth={3} />
    </Svg>
  </View>;
}

const tabs = [
  { id: 'orders', label: 'Pedidos' },
  { id: 'business', label: 'Negocios' },
  { id: 'rewards', label: 'Recompensas' },
] as const;

const statusLabel = { assigned: 'Asignado', available: 'Disponible', delivered: 'Entregado' };
const screenIn = FadeIn.duration(200).reduceMotion(ReduceMotion.System);
const completionIn = ZoomIn.duration(240).reduceMotion(ReduceMotion.System);

export default function DeliveryScreen() {
  const { colors } = useDeliveryTheme();
  const styles = makeStyles(colors);
  const [gateway] = useState(() => supabaseUrl && supabaseKey
    ? createSupabaseGateway(supabaseUrl, supabaseKey)
    : createDemoGateway());
  const [courier, setCourier] = useState<Courier | null>(null);
  const [introDone, setIntroDone] = useState(false);
  const finishIntro = useCallback(() => setIntroDone(true), []);
  const [data, setData] = useState<DeliveryData>({ businesses: [], orders: [] });
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('orders');
  const [selected, setSelected] = useState<string>();
  const [pin, setPin] = useState('');
  const [step, setStep] = useState(0);
  const [marked, setMarked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(action: () => Promise<void>) {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Ocurrió un error. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  async function openSession(next: Courier, linkBusiness = false) {
    setData(await gateway.load(next));
    setCourier(next);
    setPin('');
    if (linkBusiness) setTab('business');
  }

  function navigate(next: (typeof tabs)[number]['id'], orderId?: string) {
    setTab(next);
    setSelected(orderId);
    setStep(0);
    setMarked(false);
    setError('');
  }

  const order = data.orders.find((item) => item.id === selected);
  const demoStop = order && 'route' in order.stop ? order.stop : undefined;
  const businessName = (id: string) => data.businesses.find((business) => business.id === id)?.name;
  const pending = data.orders.filter((item) => item.status !== 'delivered');
  const delivered = data.orders.filter((item) => item.status === 'delivered');
  const points = delivered.reduce((total, item) => total + rewardPoints(item), 0);
  const rated = delivered.flatMap((item) => item.rating ? [item.rating] : []);
  const rating = rated.length ? rated.reduce((sum, item) => sum + item.business + item.customer, 0) / (rated.length * 2) : null;
  const canOpenRoute = order?.status === 'assigned' && !demoStop;

  const pinLength = isDemo ? 6 : 8;
  const pinForm = <>
    <Text style={styles.body}>{isDemo
      ? '246810 · Cocina La Milpa\n135790 · Casa Comal'
      : 'Escribe el PIN que generó el negocio para el correo de tu cuenta.'}</Text>
    <TextInput style={styles.input} accessibilityLabel="PIN de negocio" placeholder={`PIN de ${pinLength} dígitos`}
      placeholderTextColor={colors.muted} keyboardType="number-pad" maxLength={pinLength} value={pin}
      editable={!busy}
      onChangeText={(value) => setPin(value.replace(/\D/g, ''))} />
    <Button label={busy ? 'Un momento…' : 'Vincular negocio'} disabled={busy || pin.length !== pinLength}
      onPress={() => void run(async () => openSession(await gateway.linkBusiness(courier, pin)))} />
  </>;

  if (!introDone) return <DeliveryIntro onDone={finishIntro} />;

  if (!courier) {
    return <LoginScreen gateway={gateway} demo={isDemo} openSession={openSession}
      demoPinForm={pinForm} demoPinError={error} demoPinBusy={busy} />;
  }

  return <SafeAreaView style={styles.screen}>
    <View style={styles.header}>
      <View style={styles.brand}>
        <JanalMark />
        <Text style={styles.brandName}>Janal for Delivery</Text>
      </View>
      {isDemo && <Text style={styles.badge}>Demo</Text>}
    </View>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled" key={order?.id ?? tab}>
      <Animated.View entering={screenIn} style={styles.section}>
      {error && (!order || order.status === 'delivered')
        ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
        : null}
      {order ? <>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => navigate('orders')} style={styles.back}>
          <Icon name="back" /><Text style={styles.label}>Volver a pedidos</Text>
        </Pressable>
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.title}>{order.status === 'assigned' ? 'Ruta de entrega' : `Pedido ${order.label ?? order.id}`}</Text>
          <Text style={styles.body}>{businessName(order.businessId)} · {statusLabel[order.status]}
            {order.status === 'assigned' ? ` · ${order.label ?? order.id}` : ''}</Text>
        </View>
        {order.status === 'delivered' && <Animated.View entering={completionIn} style={styles.completion}
          accessibilityLiveRegion="polite">
          <Icon name="check" color={colors.availableText} />
          <Text style={styles.completionText}>Entrega confirmada</Text>
        </Animated.View>}
        {order.status === 'available' ? <Text style={styles.body}>Toma el pedido para ver los datos del cliente y la ruta.</Text> : <>
          {order.status === 'assigned' && demoStop && <RouteMap stop={demoStop} marked={marked} />}
          <View style={styles.destination}>
            <View style={styles.brandMark}><Icon name="pin" color={colors.onAccent} /></View>
            <View style={styles.orderText}>
              <Text style={styles.featureLabel}>Destino de entrega</Text>
              <Text style={styles.destinationText}>{order.stop.address}</Text>
            </View>
          </View>
          {canOpenRoute && <Text style={styles.body}>Google Maps te guía hasta el destino. Puedes usar tu ubicación actual como origen.</Text>}
          {order.status === 'assigned' && demoStop && <>
            <View style={styles.panel}>
              <Text style={styles.label}>Paso {step + 1} de {demoStop.instructions.length}</Text>
              <Text accessibilityLiveRegion="polite" style={styles.heading}>{demoStop.instructions[step]}</Text>
              <View style={styles.segment}>
                <Button label="Anterior" secondary disabled={step === 0} onPress={() => setStep(step - 1)} />
                <Button label="Siguiente" secondary disabled={step === demoStop.instructions.length - 1}
                  onPress={() => setStep(step + 1)} />
              </View>
            </View>
            <Text style={styles.body}>Ruta de demostración desde el negocio</Text>
            <Button label={marked ? 'Quitar marca del destino' : 'Marcar destino'} secondary
              onPress={() => setMarked(!marked)} />
          </>}
          <View style={styles.panel}>
            <Text style={styles.heading}>{order.customer}</Text>
            {order.phone ? <Text style={styles.body}>{order.phone}</Text> : null}
            {order.notes ? <Text style={styles.body}>{order.notes}</Text> : null}
          </View>
        </>}
      </> : tab === 'orders' ? <>
        <View style={styles.dispatch}>
          <Text accessibilityRole="header" style={styles.dispatchTitle}>Pedidos pendientes</Text>
          <View style={styles.dispatchCount}>
            <Text style={styles.metric}>{pending.length}</Text>
            <Text style={styles.featureLabel}>{pending.length === 1 ? 'pedido por atender' : 'pedidos por atender'}</Text>
          </View>
        </View>
        <View style={styles.listHeader}>
          <Text accessibilityRole="header" style={styles.heading}>Bandeja de entrega</Text>
          {!isDemo && <Button label="Actualizar" secondary icon="refresh" disabled={busy}
            onPress={() => void run(async () => setData(await gateway.load(courier)))} />}
        </View>
        {pending.length === 0 && <View style={styles.panel}>
          <Text style={styles.heading}>Bandeja al día</Text>
          <Text style={styles.body}>Aquí aparecerán los pedidos disponibles o asignados de tus negocios.</Text>
        </View>}
        {pending.map((item) => {
          const assigned = item.status === 'assigned';
          return <Pressable key={item.id} accessibilityRole="button"
          onPress={() => navigate('orders', item.id)}
          style={({ pressed }) => [styles.panel, styles.order, pressed && styles.dimmed]}>
          <View style={styles.orderText}>
            <View style={styles.orderMeta}>
              <Text style={[styles.status, assigned ? styles.assigned : styles.available]}>{statusLabel[item.status]}</Text>
              <Text style={styles.label}>Pedido {item.label ?? item.id}</Text>
            </View>
            <Text style={styles.heading}>{businessName(item.businessId)}</Text>
            <Text style={styles.body}>{item.status === 'assigned' ? item.stop.address : 'Dirección al tomar el pedido'}</Text>
          </View>
          <View style={styles.arrow}><Icon name="arrow" /></View>
        </Pressable>;
        })}
      </> : tab === 'business' ? <>
        <Text accessibilityRole="header" style={styles.title}>Mis negocios</Text>
        <Text style={styles.body}>Consulta los negocios para los que haces entregas.</Text>
        {data.businesses.map((business) => <View key={business.id} style={styles.panel}>
          <Text style={styles.heading}>{business.name}</Text>
          <Text style={styles.body}>{business.address}</Text>
        </View>)}
        <Text style={styles.heading}>{data.businesses.length ? 'Vincular otro negocio' : 'Vincular un negocio'}</Text>
        {pinForm}
        <Button label="Cerrar sesión" secondary disabled={busy} onPress={() => void run(async () => {
          await gateway.signOut();
          setCourier(null);
          setData({ businesses: [], orders: [] });
          setPin('');
          navigate('orders');
        })} />
      </> : <>
        <Text accessibilityRole="header" style={styles.title}>Recompensas</Text>
        <View style={[styles.panel, styles.balance]}>
          {rating !== null && <RatingRing rating={rating} />}
          <Text style={styles.points}>{points} puntos</Text>
          <Text style={styles.body}>{isDemo
            ? 'Cada estrella del negocio y del cliente suma 5 puntos cuando ambas calificaciones están disponibles.'
            : 'Las calificaciones de pedidos reales aún no están habilitadas.'}</Text>
        </View>
        <Text accessibilityRole="header" style={styles.heading}>Entregas completadas</Text>
        {delivered.length === 0 && <Text style={styles.body}>Aquí aparecerán tus entregas y sus calificaciones.</Text>}
        {delivered.map((item) => <View key={item.id} style={styles.panel}>
          <Text style={styles.heading}>{item.label ?? item.id} · {businessName(item.businessId)}</Text>
          <Text style={styles.body}>{item.rating
            ? `Negocio ${item.rating.business}/5 · Cliente ${item.rating.customer}/5 · +${rewardPoints(item)} puntos`
            : 'Pendiente de calificaciones'}</Text>
        </View>)}
      </>}
      </Animated.View>
    </ScrollView>
    {order && order.status !== 'delivered' && <View style={styles.actionDock}>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {canOpenRoute && <Button label="Iniciar ruta" icon="route" disabled={busy}
        onPress={() => void run(() => openDeliveryRoute(order.stop.address))} />}
      <Button label={order.status === 'available' ? 'Tomar pedido' : 'Confirmar entrega'}
        icon={order.status === 'available' ? 'arrow' : 'check'} secondary={canOpenRoute} disabled={busy}
        onPress={() => void run(async () => {
          await gateway.advanceOrder(courier, order);
          setData(await gateway.load(courier));
        })} />
    </View>}
    <View style={styles.nav}>
      {tabs.map(({ id, label }) => <Pressable key={id} accessibilityRole="tab"
        accessibilityState={{ selected: tab === id }} disabled={busy}
        onPress={() => navigate(id)} style={styles.navItem}>
        <View style={[styles.navIcon, tab === id && styles.selected]}>
          <Icon name={id} color={tab === id ? colors.onAccent : colors.primary} />
        </View>
        <Text style={styles.navLabel}>{label}</Text>
      </Pressable>)}
    </View>
  </SafeAreaView>;
}

function makeStyles(colors: DeliveryColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingVertical: 10, backgroundColor: colors.surface },
    brand: { flexDirection: 'row', gap: 10, alignItems: 'center', flexShrink: 1 },
    brandMark: { backgroundColor: colors.accent, padding: 8, borderRadius: 12, alignSelf: 'flex-start' },
    brandName: { ...typography.heading, color: colors.ink, flexShrink: 1 },
    badge: { ...typography.label, backgroundColor: colors.soft, color: colors.primary, borderRadius: 12,
      paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden' },
    scroll: { flex: 1 },
    scrollContent: { padding: 20, paddingBottom: 28, width: '100%', maxWidth: 660, alignSelf: 'center' },
    section: { gap: 14 },
    title: { ...typography.title, color: colors.ink },
    heading: { ...typography.heading, color: colors.ink },
    body: { ...typography.body, color: colors.muted },
    label: { ...typography.label, color: colors.muted },
    dispatch: { backgroundColor: colors.feature, borderRadius: 28, padding: 22, gap: 10 },
    dispatchTitle: { ...typography.title, color: colors.onFeature },
    dispatchCount: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 14 },
    metric: { ...typography.display, color: colors.metric },
    featureLabel: { ...typography.label, color: colors.featureMuted, flexShrink: 1 },
    listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      flexWrap: 'wrap', gap: 8, marginTop: 6 },
    panel: { backgroundColor: colors.surface, borderRadius: 24, padding: 18, gap: 7,
      boxShadow: `0px 4px 14px ${colors.shadow}14` },
    order: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 80 },
    orderText: { flex: 1, gap: 5 },
    orderMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    status: { ...typography.label, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, overflow: 'hidden' },
    assigned: { backgroundColor: colors.assignedSurface, color: colors.assignedText },
    available: { backgroundColor: colors.availableSurface, color: colors.availableText },
    arrow: { backgroundColor: colors.soft, padding: 10, borderRadius: 14 },
    destination: { backgroundColor: colors.feature, borderRadius: 26, padding: 18, gap: 12,
      flexDirection: 'row', alignItems: 'flex-start' },
    destinationText: { ...typography.heading, color: colors.onFeature },
    completion: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 24, padding: 14,
      backgroundColor: colors.availableSurface },
    completionText: { ...typography.label, color: colors.availableText, flexShrink: 1 },
    balance: { alignItems: 'flex-start', gap: 12 },
    points: { ...typography.title, color: colors.ink },
    button: { backgroundColor: colors.accent, borderRadius: 24, paddingHorizontal: 17, paddingVertical: 12,
      minHeight: 48, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, overflow: 'hidden' },
    buttonText: { ...typography.action, color: colors.onAccent, textAlign: 'center', flexShrink: 1 },
    outline: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
    secondaryText: { color: colors.ink },
    dimmed: { opacity: 0.78 },
    segment: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    selected: { backgroundColor: colors.accent },
    input: { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.border,
      borderWidth: 1, borderRadius: 16, minHeight: 52, fontSize: typography.body.fontSize, paddingHorizontal: 14 },
    error: { ...typography.body, color: colors.error },
    back: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, alignSelf: 'flex-start' },
    map: { borderRadius: 26, overflow: 'hidden' },
    actionDock: { width: '94%', maxWidth: 620, alignSelf: 'center', padding: 10, gap: 6, marginBottom: 8,
      backgroundColor: colors.surface, borderRadius: 26, boxShadow: `0px -4px 18px ${colors.shadow}22` },
    nav: { flexDirection: 'row', borderTopWidth: 1, borderColor: colors.border,
      backgroundColor: colors.surface, paddingVertical: 4 },
    navItem: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 4 },
    navIcon: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: 16 },
    navLabel: { ...typography.label, fontSize: 12, textAlign: 'center', color: colors.ink },
  });
}
