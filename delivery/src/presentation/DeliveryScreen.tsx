import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import type { Courier, DeliveryData } from '../application/gateway';
import { rewardPoints, type DemoStop } from '../domain/delivery';
import { createDemoGateway } from '../infrastructure/demo';
import { openDeliveryRoute } from '../infrastructure/googleMaps';
import { createSupabaseGateway } from '../infrastructure/supabase';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const isDemo = !supabaseUrl || !supabaseKey;

const colors = {
  background: '#F7F8F4', surface: '#FFFFFF', ink: '#19251E', muted: '#4C6053',
  primary: '#20593D', soft: '#E0EFDF', border: '#D4DED4', error: '#9E2520',
};

const icons = {
  orders: 'M20 6h-2V4H6v2H4v14h16V6zM8 6h8v2H8V6zm0 5h8v2H8v-2zm0 4h6v2H8v-2z',
  business: 'M3 4h18v2H3V4zm0 4h18l1 5h-2v7h-9v-5H7v5H4v-7H2l1-5zm11 7v3h4v-3h-4z',
  rewards: 'M12 17.3 18.2 21l-1.6-7L22 9.3l-7.2-.6L12 2 9.2 8.7 2 9.3 7.4 14l-1.6 7z',
  back: 'M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z',
  arrow: 'M4 11h12.2l-5.6-5.6L12 4l8 8-8 8-1.4-1.4 5.6-5.6H4z',
  pin: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 10a3 3 0 1 1 0-6 3 3 0 0 1 0 6z',
};

function Icon({ name, color = colors.primary }: { name: keyof typeof icons; color?: string }) {
  return <Svg width={22} height={22} viewBox="0 0 24 24" accessible={false}>
    <Path d={icons[name]} fill={color} />
  </Svg>;
}

function Button({ label, onPress, secondary, disabled }: {
  label: string; onPress: () => void; secondary?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
    style={({ pressed }) => [styles.button, secondary && styles.outline,
      (pressed || disabled) && styles.dimmed]}>
    <Text style={[styles.buttonText, secondary && styles.green]}>{label}</Text>
  </Pressable>;
}

function RouteMap({ stop, marked }: { stop: DemoStop; marked: boolean }) {
  const [x, y] = stop.position;
  const streets = 'M0 34H360 M0 74H360 M0 118H360 M0 158H360 M0 194H360 M48 0V224 M90 0V224 M124 0V224 M187 0V224 M235 0V224 M272 0V224 M322 0V224';
  return <View style={styles.map} accessible accessibilityLabel={`Mapa esquemático hacia ${stop.address}`}>
    <Svg width="100%" height={224} viewBox="0 0 360 224" preserveAspectRatio="xMidYMid slice">
      <Rect width={360} height={224} fill="#E4E9DF" />
      <Rect x={135} y={84} width={41} height={23} rx={4} fill="#C6DBC2" />
      <Rect x={281} y={128} width={32} height={20} rx={4} fill="#C6DBC2" />
      <Path d={streets} fill="none" stroke="#F8FBF7" strokeWidth={8} />
      <Path d={stop.route} fill="none" stroke={colors.primary} strokeWidth={5} strokeLinejoin="round" />
      <Circle cx={48} cy={158} r={7} fill={colors.primary} stroke="white" strokeWidth={3} />
      <Circle cx={x} cy={y} r={marked ? 12 : 8} fill="#AD4229" stroke="white" strokeWidth={3} />
    </Svg>
  </View>;
}

const tabs = [
  { id: 'orders', label: 'Pedidos' },
  { id: 'business', label: 'Negocios' },
  { id: 'rewards', label: 'Recompensas' },
] as const;

const statusLabel = { assigned: 'Asignado', available: 'Disponible', delivered: 'Entregado' };

export default function DeliveryScreen() {
  const [gateway] = useState(() => supabaseUrl && supabaseKey
    ? createSupabaseGateway(supabaseUrl, supabaseKey)
    : createDemoGateway());
  const [courier, setCourier] = useState<Courier | null>(null);
  const [data, setData] = useState<DeliveryData>({ businesses: [], orders: [] });
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('orders');
  const [selected, setSelected] = useState<string>();
  const [method, setMethod] = useState<'account' | 'pin'>('account');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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

  async function openSession(next: Courier) {
    setData(await gateway.load(next));
    setCourier(next);
    setPassword('');
    setPin('');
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

  const pinForm = <>
    <Text style={styles.body}>246810 · Cocina La Milpa{'\n'}135790 · Casa Comal</Text>
    <TextInput style={styles.input} accessibilityLabel="PIN de negocio" placeholder="PIN de 6 dígitos"
      placeholderTextColor={colors.muted} keyboardType="number-pad" maxLength={6} value={pin}
      onChangeText={(value) => setPin(value.replace(/\D/g, ''))} />
    <Button label="Vincular negocio" disabled={busy || pin.length !== 6}
      onPress={() => void run(async () => openSession(await gateway.linkBusiness(courier, pin)))} />
  </>;

  return <SafeAreaView style={styles.screen}>
    <View style={styles.header}>
      <View style={styles.brand}>
        <View style={styles.brandMark}><Icon name="pin" color="white" /></View>
        <Text style={styles.brandName}>Janal for Delivery</Text>
      </View>
      {isDemo && <Text style={styles.badge}>Demo</Text>}
    </View>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled" key={order?.id ?? (courier ? tab : method)}>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {!courier ? <>
        <Text accessibilityRole="header" style={styles.title}>Tu jornada de entregas</Text>
        <Text style={styles.body}>Accede a tus negocios, consulta tus pedidos y sigue cada entrega desde un solo lugar.</Text>
        {isDemo && <View style={styles.segment}>
          {(['account', 'pin'] as const).map((value) => <Pressable key={value}
            accessibilityRole="button" accessibilityState={{ selected: method === value }} disabled={busy}
            onPress={() => { setMethod(value); setError(''); }}
            style={[styles.segmentItem, method === value && styles.selected]}>
            <Text style={styles.label}>{value === 'account' ? 'Mi cuenta' : 'PIN de negocio'}</Text>
          </Pressable>)}
        </View>}
        {isDemo && method === 'pin' ? pinForm : <>
          {isDemo && <Text style={styles.body}>Correo demo@janal.mx{'\n'}Contraseña janal-demo</Text>}
          <TextInput style={styles.input} accessibilityLabel="Correo electrónico" placeholder="Correo electrónico"
            placeholderTextColor={colors.muted} autoCapitalize="none" autoComplete="email"
            keyboardType="email-address" value={email} onChangeText={setEmail} />
          <TextInput style={styles.input} accessibilityLabel="Contraseña" placeholder="Contraseña"
            placeholderTextColor={colors.muted} secureTextEntry value={password} onChangeText={setPassword} />
          <Button label="Iniciar sesión" disabled={busy || !email.trim() || !password}
            onPress={() => void run(async () => openSession(await gateway.signIn(email, password)))} />
        </>}
      </> : order ? <>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => navigate('orders')} style={styles.back}>
          <Icon name="back" /><Text style={styles.label}>Volver a pedidos</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>Pedido {order.label ?? order.id}</Text>
        <Text style={styles.body}>{businessName(order.businessId)} · {statusLabel[order.status]}</Text>
        {order.status === 'available' ? <Text style={styles.body}>Toma el pedido para ver los datos del cliente y la ruta.</Text> : <>
          <View style={styles.panel}>
            <Text style={styles.heading}>{order.customer}</Text>
            <Text style={styles.body}>{order.stop.address}</Text>
            <Text style={styles.body}>{order.phone}</Text>
            <Text style={styles.body}>{order.notes}</Text>
          </View>
          {order.status === 'assigned' && !demoStop && <>
            <Text style={styles.body}>Puedes usar tu ubicación actual como punto de partida.</Text>
            <Button label="Abrir ruta en Google Maps" disabled={busy}
              onPress={() => void run(() => openDeliveryRoute(order.stop.address))} />
          </>}
          {order.status === 'assigned' && demoStop && <>
            <RouteMap stop={demoStop} marked={marked} />
            <Text style={styles.body}>Ruta de demostración desde el negocio</Text>
            <Button label={marked ? 'Quitar marca del destino' : 'Marcar destino'} secondary
              onPress={() => setMarked(!marked)} />
            <View style={styles.panel}>
              <Text style={styles.label}>Paso {step + 1} de {demoStop.instructions.length}</Text>
              <Text accessibilityLiveRegion="polite" style={styles.heading}>{demoStop.instructions[step]}</Text>
              <View style={styles.segment}>
                <Button label="Anterior" secondary disabled={step === 0} onPress={() => setStep(step - 1)} />
                <Button label="Siguiente" secondary disabled={step === demoStop.instructions.length - 1}
                  onPress={() => setStep(step + 1)} />
              </View>
            </View>
          </>}
        </>}
        {order.status !== 'delivered' && <Button
          label={order.status === 'available' ? 'Tomar pedido' : 'Confirmar entrega'} disabled={busy}
          onPress={() => void run(async () => {
            await gateway.advanceOrder(courier, order);
            setData(await gateway.load(courier));
          })} />}
      </> : tab === 'orders' ? <>
        <Text accessibilityRole="header" style={styles.title}>Pedidos pendientes</Text>
        <Text style={styles.body}>Hola, {courier.name}. Tienes {pending.length} {pending.length === 1 ? 'pedido' : 'pedidos'} por atender.</Text>
        {!isDemo && <Button label="Actualizar pedidos" secondary disabled={busy}
          onPress={() => void run(async () => setData(await gateway.load(courier)))} />}
        {pending.length === 0 && <Text style={styles.body}>Cuando haya un pedido disponible o asignado, aparecerá aquí.</Text>}
        {pending.map((item) => <Pressable key={item.id} accessibilityRole="button"
          onPress={() => navigate('orders', item.id)}
          style={({ pressed }) => [styles.panel, styles.order, pressed && styles.dimmed]}>
          <View style={styles.orderText}>
            <Text style={styles.label}>{statusLabel[item.status]} · {item.label ?? item.id}</Text>
            <Text style={styles.heading}>{businessName(item.businessId)}</Text>
            <Text style={styles.body}>{item.status === 'assigned' ? item.stop.address : 'Dirección al tomar el pedido'}</Text>
          </View>
          <Icon name="arrow" />
        </Pressable>)}
      </> : tab === 'business' ? <>
        <Text accessibilityRole="header" style={styles.title}>Mis negocios</Text>
        <Text style={styles.body}>Consulta los negocios para los que haces entregas.</Text>
        {data.businesses.map((business) => <View key={business.id} style={styles.panel}>
          <Text style={styles.heading}>{business.name}</Text>
          <Text style={styles.body}>{business.address}</Text>
        </View>)}
        {isDemo ? <>
          <Text style={styles.heading}>Vincular otro negocio</Text>
          {pinForm}
        </> : data.businesses.length === 0 && <Text style={styles.body}>Solicita al negocio que habilite tu cuenta.</Text>}
        <Button label="Cerrar sesión" secondary disabled={busy} onPress={() => void run(async () => {
          await gateway.signOut();
          setCourier(null);
          setData({ businesses: [], orders: [] });
          setEmail('');
          setPin('');
          navigate('orders');
        })} />
      </> : <>
        <Text accessibilityRole="header" style={styles.title}>Recompensas</Text>
        <View style={[styles.panel, styles.balance]}>
          <Text style={styles.heading}>{points} puntos</Text>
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
    </ScrollView>
    {courier && <View style={styles.nav}>
      {tabs.map(({ id, label }) => <Pressable key={id} accessibilityRole="tab"
        accessibilityState={{ selected: tab === id }} disabled={busy}
        onPress={() => navigate(id)} style={styles.navItem}>
        <View style={[styles.navIcon, tab === id && styles.selected]}><Icon name={id} /></View>
        <Text style={styles.label}>{label}</Text>
      </Pressable>)}
    </View>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.border },
  brand: { flexDirection: 'row', gap: 10, alignItems: 'center', flexShrink: 1 },
  brandMark: { backgroundColor: colors.primary, padding: 8, borderRadius: 12 },
  brandName: { color: colors.ink, fontSize: 18, fontWeight: '700', flexShrink: 1 },
  badge: { backgroundColor: colors.soft, color: colors.primary, borderRadius: 12,
    paddingHorizontal: 10, paddingVertical: 4, fontWeight: '700', overflow: 'hidden' },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 36, width: '100%', maxWidth: 620,
    alignSelf: 'center', gap: 16 },
  title: { fontSize: 34, fontWeight: '800', color: colors.ink, letterSpacing: -0.8 },
  heading: { color: colors.ink, fontSize: 19, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 23, color: colors.muted },
  label: { fontSize: 13, fontWeight: '700', color: colors.primary },
  panel: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 16, padding: 16, gap: 7 },
  order: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  orderText: { flex: 1, gap: 5 },
  balance: { backgroundColor: colors.soft },
  button: { backgroundColor: colors.primary, borderRadius: 24, paddingHorizontal: 18,
    paddingVertical: 13, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: 'white', fontWeight: '700', fontSize: 16, textAlign: 'center' },
  outline: { backgroundColor: colors.background, borderColor: colors.primary, borderWidth: 1 },
  green: { color: colors.primary },
  dimmed: { opacity: 0.55 },
  segment: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segmentItem: { flexGrow: 1, borderRadius: 24, borderWidth: 1, borderColor: colors.border,
    minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  selected: { backgroundColor: colors.soft },
  input: { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.border,
    borderWidth: 1, borderRadius: 12, minHeight: 52, fontSize: 16, paddingHorizontal: 14 },
  error: { color: colors.error, fontSize: 16 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, alignSelf: 'flex-start' },
  map: { borderRadius: 16, overflow: 'hidden' },
  nav: { flexDirection: 'row', borderTopWidth: 1, borderColor: colors.border, paddingVertical: 6 },
  navItem: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 },
  navIcon: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: 16 },
});
