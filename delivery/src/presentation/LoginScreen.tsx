import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DeliveryWordmark, DispatchStreet } from './DeliveryIntro';
import { typography, useDeliveryTheme, type DeliveryColors } from './deliveryTheme';

import type { Courier, DeliveryGateway } from '../application/gateway';

type Props = {
  gateway: DeliveryGateway;
  demo: boolean;
  openSession: (courier: Courier, linkBusiness?: boolean) => Promise<void>;
  demoPinForm: ReactNode;
  demoPinError: string;
  demoPinBusy: boolean;
};

export default function LoginScreen({ gateway, demo, openSession, demoPinForm, demoPinError, demoPinBusy }: Props) {
  const { colors } = useDeliveryTheme();
  const styles = makeStyles(colors);
  const [mode, setMode] = useState<'welcome' | 'signIn' | 'signUp'>('welcome');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [businessOpen, setBusinessOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const signup = mode === 'signUp';
  const canSubmit = email.includes('@') && (signup ? password.length >= 6 : password.length > 0);

  async function submit() {
    if (!canSubmit || busy || demoPinBusy) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (signup && !gateway.signUp) {
        setNotice('La creación de cuentas está disponible al conectar Delivery con Supabase.');
        return;
      }
      const next = signup
        ? await gateway.signUp?.(email, password)
        : await gateway.signIn(email, password);
      if (next) {
        await openSession(next, businessOpen && !demo);
      } else {
        setMode('signIn');
        setPassword('');
        setNotice('Si el correo puede registrarse, recibirás un enlace. Confírmalo y vuelve aquí para iniciar sesión.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo completar el acceso. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  return <SafeAreaView style={styles.screen}>
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.brandRow}>
          <DeliveryWordmark />
          {demo && <Text style={styles.demo}>Demo</Text>}
        </View>
        <DispatchStreet />
        <View style={styles.sheet}>
          {mode !== 'welcome' && <Pressable accessibilityRole="button" style={styles.back}
            disabled={busy || demoPinBusy} onPress={() => {
              setMode('welcome');
              setBusinessOpen(false);
              setPassword('');
              setNotice('');
              setError('');
            }}>
            <Text style={styles.businessTitle}>Volver al inicio</Text>
          </Pressable>}
          <View style={styles.intro}>
            <Text accessibilityRole="header" style={styles.title}>
              {mode === 'welcome' ? 'La ciudad es tu ruta' : signup ? 'Crea tu cuenta' : 'Inicia sesión'}
            </Text>
            <Text style={styles.copy}>{mode === 'welcome'
              ? 'Tus negocios, pedidos y rutas de entrega en un solo lugar.'
              : businessOpen && !demo ? 'Usa el correo que diste al negocio. Podrás ingresar el PIN al entrar.'
              : signup ? 'Regístrate con tu correo para empezar a repartir.' : 'Entra para consultar tus pedidos y rutas.'}</Text>
          </View>
          {mode === 'welcome' ? <View style={styles.form}>
            <Pressable accessibilityRole="button" style={styles.submit}
              onPress={() => setMode('signIn')}>
              <Text style={styles.submitText}>Iniciar sesión</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={[styles.submit, styles.secondary]}
              onPress={() => setMode('signUp')}>
              <Text style={[styles.submitText, styles.secondaryText]}>Crear cuenta</Text>
            </Pressable>
          </View> :
          <View style={styles.form}>
            {demo && !signup && <Text style={styles.copy}>demo@janal.mx · janal-demo</Text>}
            <View style={styles.field}>
              <Text style={styles.label}>Correo electrónico</Text>
              <TextInput style={styles.input} accessibilityLabel="Correo electrónico" placeholder="tu@correo.com"
                placeholderTextColor={colors.muted} autoCapitalize="none" autoComplete="email" autoCorrect={false}
                keyboardType="email-address" value={email} editable={!busy} onChangeText={setEmail} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Contraseña</Text>
              <TextInput style={styles.input} accessibilityLabel="Contraseña"
                placeholder={signup ? 'Al menos 6 caracteres' : 'Escribe tu contraseña'}
                placeholderTextColor={colors.muted} secureTextEntry autoCapitalize="none"
                autoComplete={signup ? 'new-password' : 'current-password'} returnKeyType="go"
                value={password} editable={!busy} onChangeText={setPassword} onSubmitEditing={() => void submit()} />
            </View>
            {notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            <Pressable accessibilityRole="button" accessibilityState={{ busy }}
              disabled={!canSubmit || busy || demoPinBusy} onPress={() => void submit()}
              style={({ pressed }) => [styles.submit, (!canSubmit || busy || demoPinBusy) && styles.disabled,
                pressed && styles.pressed]}>
              <Text style={styles.submitText}>{busy ? 'Un momento…' : signup ? 'Crear cuenta' : 'Iniciar sesión'}</Text>
            </Pressable>
            {businessOpen && !demo && !signup && <Pressable accessibilityRole="button"
              style={styles.back} disabled={busy} onPress={() => {
                setMode('signUp');
                setPassword('');
                setError('');
                setNotice('');
              }}>
              <Text style={styles.businessTitle}>Crear una cuenta para usar mi PIN</Text>
            </Pressable>}
          </View>
          }
          <View style={styles.business}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: businessOpen }}
              disabled={busy || demoPinBusy}
              onPress={() => {
                setBusinessOpen(demo ? !businessOpen : true);
                if (!demo && mode === 'welcome') setMode('signIn');
              }} style={styles.businessRow}>
              <View style={styles.businessText}>
                <Text style={styles.businessTitle}>Ya pertenezco a un negocio</Text>
                <Text style={styles.businessCopy}>Acceso con PIN de Janal</Text>
              </View>
            </Pressable>
            {businessOpen && demo && <View style={styles.form}>
                {demoPinError ? <Text accessibilityRole="alert" style={styles.error}>{demoPinError}</Text> : null}
                {demoPinForm}
              </View>}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function makeStyles(colors: DeliveryColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { width: '100%', maxWidth: 480, alignSelf: 'center', padding: 20, paddingBottom: 32 },
    brandRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
    demo: { color: colors.primary, backgroundColor: colors.soft, borderRadius: 12,
      paddingHorizontal: 9, paddingVertical: 4, fontWeight: '700', overflow: 'hidden' },
    sheet: { backgroundColor: colors.surface, borderRadius: 16, padding: 18, gap: 16,
      marginTop: -10, borderWidth: 1, borderColor: colors.border },
    intro: { gap: 5 },
    title: { ...typography.title, color: colors.ink },
    copy: { color: colors.muted, fontSize: 15, lineHeight: 22 },
    form: { gap: 12 },
    field: { gap: 5 },
    label: { color: colors.ink, fontSize: 14, fontWeight: '700' },
    input: { backgroundColor: colors.background, color: colors.ink, borderWidth: 1, borderColor: colors.border,
      borderRadius: 12, minHeight: 48, paddingHorizontal: 14, paddingVertical: 9, fontSize: 16 },
    submit: { backgroundColor: colors.accent, minHeight: 50, borderRadius: 14, alignItems: 'center',
      justifyContent: 'center', padding: 10 },
    submitText: { ...typography.action, color: colors.onAccent, textAlign: 'center' },
    secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary },
    secondaryText: { color: colors.primary },
    disabled: { backgroundColor: colors.accent, opacity: 0.55 },
    pressed: { backgroundColor: colors.accentEnd },
    notice: { color: colors.primary, backgroundColor: colors.soft, borderRadius: 12,
      padding: 12, fontSize: 15, lineHeight: 21 },
    error: { color: colors.error, fontSize: 15 },
    back: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' },
    business: { borderTopWidth: 1, borderColor: colors.border, paddingTop: 5, gap: 6 },
    businessRow: { minHeight: 54, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    businessText: { flexGrow: 1, flexShrink: 1 },
    businessTitle: { color: colors.primary, fontWeight: '800', fontSize: 15 },
    businessCopy: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  });
}
