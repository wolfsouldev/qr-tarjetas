import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import QRCodeStyled from 'react-native-qrcode-styled';
import { captureRef } from 'react-native-view-shot';
import { ActivityIndicator, Button, Checkbox, Chip, HelperText, Snackbar, Text, TextInput, useTheme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCards } from '@/src/context/cards-context';
import { getQrPreferences, saveQrPreferences } from '@/src/database';
import { pickAndPersistImage } from '@/src/lib/images';
import { getPreset, hasSafeContrast, QR_PRESETS } from '@/src/lib/qr-styles';
import { buildTransfermovilPayload, isValidAlias, isValidPhone, onlyDigits, resolveQrLogo } from '@/src/lib/transfermovil';
import { LogoFrameId, QrPreferences, QrShapeId, QrStyleId } from '@/src/types';

const FOREGROUND_COLORS = ['#082F49', '#064E3B', '#4C0519', '#312E81', '#3F0A0A', '#3B0764', '#172554', '#451A03', '#143C2B', '#F8FAFC'];
const BACKGROUND_COLORS = ['#F8FAFC', '#F0F9FF', '#ECFDF5', '#FFF1F2', '#F5F3FF', '#FFFBEB', '#FEFCE8', '#EFF6FF', '#FFF7ED', '#0F172A'];
const QR_SHAPES: { id: QrShapeId; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; radius: number | `${number}%` }[] = [
  { id: 'square', label: 'Recto', icon: 'grid', radius: 0 },
  { id: 'soft', label: 'Suave', icon: 'square-rounded-outline', radius: '25%' },
  { id: 'round', label: 'Redondo', icon: 'circle-outline', radius: '50%' },
];
const QR_SIZE = Math.min(292, Dimensions.get('window').width - 54);
const LOGO_FRAMES: { id: LogoFrameId; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }[] = [
  { id: 'none', label: 'Libre', icon: 'minus' },
  { id: 'round', label: 'Redondo', icon: 'circle-outline' },
  { id: 'soft', label: 'Suave', icon: 'square-rounded-outline' },
  { id: 'diamond', label: 'Diamante', icon: 'diamond-outline' },
];
const StyledQr = QRCodeStyled as unknown as React.ComponentType<React.ComponentProps<typeof QRCodeStyled> & { errorCorrectionLevel?: 'H' }>

export default function GenerateScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ cardId?: string; quick?: string; quickId?: string }>();
  const { cards, addPhone } = useCards();
  const previewRef = useRef<View>(null);
  const quickStarted = useRef(false);
  const [ready, setReady] = useState(false);
  const [remembered, setRemembered] = useState<QrPreferences | null>(null);
  const [cardId, setCardId] = useState('');
  const [phoneId, setPhoneId] = useState('custom');
  const [customPhone, setCustomPhone] = useState(''); const [customAlias, setCustomAlias] = useState(''); const [customImage, setCustomImage] = useState<string | null>(null); const [saveFavorite, setSaveFavorite] = useState(false);
  const [styleId, setStyleId] = useState<QrStyleId>('azul'); const [foreground, setForeground] = useState(getPreset().foreground); const [background, setBackground] = useState(getPreset().background); const [shape, setShape] = useState<QrShapeId>('soft'); const [logoFrame, setLogoFrame] = useState<LogoFrameId>('soft'); const [amount, setAmount] = useState(''); const [currency, setCurrency] = useState<'CUP' | 'MLC' | 'USD'>('CUP');
  const [payload, setPayload] = useState(''); const [previewOpen, setPreviewOpen] = useState(false); const [quickEditing, setQuickEditing] = useState(false); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [submitted, setSubmitted] = useState(false);
  const isQuick = params.quick === '1' && !quickEditing;
  const card = cards.find((item) => item.id === cardId) ?? cards[0];
  const selectedPhone = card?.phones.find((item) => item.id === phoneId);
  const phoneValue = selectedPhone?.phone ?? customPhone;
  const logo = resolveQrLogo(selectedPhone?.imageUri ?? customImage, card?.imageUri);
  const contrastOk = hasSafeContrast(foreground, background);
  const shapeConfig = useMemo(() => QR_SHAPES.find((item) => item.id === shape) ?? QR_SHAPES[1], [shape]);

  useEffect(() => {
    getQrPreferences().then((preference) => {
      setRemembered(preference);
      if (preference) {
        setStyleId(preference.styleId); setForeground(preference.foreground); setBackground(preference.background); setShape(preference.shape); setLogoFrame(preference.logoFrame ?? 'soft'); setAmount(preference.amount ?? ''); setCurrency(preference.currency ?? 'CUP');
      }
      setCardId(params.cardId ?? preference?.cardId ?? cards[0]?.id ?? '');
      setReady(true);
    }).catch(() => { setCardId(params.cardId ?? cards[0]?.id ?? ''); setReady(true); });
  // The initial settings are intentionally read once per mounted generator.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (ready && params.cardId && params.cardId !== cardId) setCardId(params.cardId);
  }, [ready, params.cardId, cardId]);

  useEffect(() => {
    if (ready && !cardId && cards[0]) setCardId(params.cardId ?? remembered?.cardId ?? cards[0].id);
  }, [cards, cardId, params.cardId, ready, remembered?.cardId]);

  useEffect(() => {
    if (!card) return;
    const rememberedPhone = card.id === remembered?.cardId ? card.phones.find((item) => item.id === remembered.phoneId) : undefined;
    const defaultPhone = rememberedPhone ?? card.phones.find((item) => item.isDefault) ?? card.phones[0];
    setPhoneId(defaultPhone?.id ?? 'custom');
    if (!remembered) {
      const preset = getPreset(card.qrStyle);
      setStyleId(preset.id); setForeground(preset.foreground); setBackground(preset.background);
    }
    setPayload('');
  // Switching configuration must not reset the preview after generation.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.id, ready]);
  useEffect(() => { quickStarted.current = false; setQuickEditing(false); }, [params.cardId, params.quick, params.quickId]);
  useEffect(() => {
    if (!ready || !isQuick || quickStarted.current || !card || !selectedPhone || !contrastOk) return;
    quickStarted.current = true;
    const nextPayload = buildTransfermovilPayload(card.cardNumber, selectedPhone.phone);
    setPayload(nextPayload); setPreviewOpen(true);
    void persistPreferences(card.id, selectedPhone.id);
  // Persist the configuration used for this quick-generation action.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, params.quick, params.quickId, isQuick, card?.id, selectedPhone?.id, contrastOk]);
  const persistPreferences = async (nextCardId: string, nextPhoneId: string | null) => {
    const preferences: QrPreferences = { cardId: nextCardId, phoneId: nextPhoneId, styleId, foreground, background, shape, amount, currency, logoFrame };
    setRemembered(preferences);
    await saveQrPreferences(preferences);
  };
  const choosePreset = (id: QrStyleId) => { const preset = getPreset(id); setStyleId(id); setForeground(preset.foreground); setBackground(preset.background); setPayload(''); };
  const generate = async () => {
    setSubmitted(true);
    if (!card || !isValidPhone(phoneValue) || !contrastOk || (phoneId === 'custom' && saveFavorite && !isValidAlias(customAlias))) return;
    try {
      let savedPhoneId: string | null = selectedPhone?.id ?? null;
      if (phoneId === 'custom' && saveFavorite) { savedPhoneId = await addPhone(card.id, { alias: customAlias, phone: customPhone, imageUri: customImage }); setPhoneId(savedPhoneId); }
      setPayload(buildTransfermovilPayload(card.cardNumber, phoneValue));
      await persistPreferences(card.id, savedPhoneId);
      setPreviewOpen(true);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'No se pudo generar el QR.'); }
  };
  const capture = async () => { if (!previewRef.current) throw new Error('Genera primero la vista previa.'); return captureRef(previewRef, { format: 'png', quality: 1, result: 'tmpfile' }); };
  const save = async () => { setBusy(true); try { const permission = await MediaLibrary.requestPermissionsAsync(true); if (!permission.granted) throw new Error('Permite guardar imágenes en la galería desde los ajustes del dispositivo.'); await MediaLibrary.createAssetAsync(await capture()); setMessage('QR guardado en la galería.'); } catch (error) { setMessage(error instanceof Error ? error.message : 'No se pudo guardar.'); } finally { setBusy(false); } };
  const share = async () => { setBusy(true); try { if (!(await Sharing.isAvailableAsync())) throw new Error('Compartir no está disponible en este dispositivo.'); await Sharing.shareAsync(await capture(), { mimeType: 'image/png', dialogTitle: `QR de ${card?.alias ?? 'Transfermóvil'}`, UTI: 'public.png' }); } catch (error) { setMessage(error instanceof Error ? error.message : 'No se pudo compartir.'); } finally { setBusy(false); } };
  const closePreview = () => { if (isQuick) router.replace('/'); else setPreviewOpen(false); };
  const editPreview = () => { if (isQuick) setQuickEditing(true); setPreviewOpen(false); };

  if (!ready || (isQuick && !previewOpen)) return <SafeAreaView style={[styles.safe, styles.center, { backgroundColor: theme.colors.background }]}><ActivityIndicator /></SafeAreaView>;
  if (!cards.length) return <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]} edges={['top']}><View style={styles.noCards}><View style={[styles.noCardsIcon, { backgroundColor: theme.colors.primaryContainer }]}><MaterialCommunityIcons name="qrcode-edit" size={60} color={theme.colors.primary} /></View><Text variant="headlineSmall" style={styles.bold}>Primero añade una tarjeta</Text><Text style={[styles.centerText, { color: theme.colors.onSurfaceVariant }]}>Cuando tengas una tarjeta guardada podrás generar aquí sus códigos QR.</Text></View></SafeAreaView>;

  return <SafeAreaView style={[styles.safe, { backgroundColor: theme.colors.background }]} edges={['top']}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Animated.View entering={FadeInDown.springify()}><Text variant="headlineMedium" style={styles.title}>Crear código QR</Text><Text style={{ color: theme.colors.onSurfaceVariant }}>Elige, genera y comparte en segundos</Text></Animated.View>
    <Section title="Tarjeta"><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{cards.map((item) => <Chip key={item.id} selected={item.id === card?.id} icon="credit-card-outline" onPress={() => setCardId(item.id)}>{item.alias} · {item.cardNumber.slice(-4)}</Chip>)}</ScrollView></Section>
    <Section title="Destino"><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{card?.phones.map((item) => <Chip key={item.id} selected={phoneId === item.id} icon={item.isDefault ? 'star' : 'account-outline'} onPress={() => { setPhoneId(item.id); setPayload(''); }}>{item.alias}</Chip>)}<Chip selected={phoneId === 'custom'} icon="plus" onPress={() => { setPhoneId('custom'); setPayload(''); }}>Otro</Chip></ScrollView>{phoneId === 'custom' && <Animated.View entering={FadeIn} style={styles.custom}><TextInput mode="outlined" label="Teléfono" value={customPhone} keyboardType="number-pad" maxLength={8} onChangeText={(value) => { setCustomPhone(onlyDigits(value).slice(0, 8)); setPayload(''); }} error={submitted && !isValidPhone(customPhone)} /><HelperText type="error" visible={submitted && !isValidPhone(customPhone)}>Debe tener 8 dígitos.</HelperText><Checkbox.Item label="Guardar como favorito" status={saveFavorite ? 'checked' : 'unchecked'} onPress={() => setSaveFavorite(!saveFavorite)} position="leading" style={styles.checkbox} />{saveFavorite && <><TextInput mode="outlined" label="Alias del teléfono" value={customAlias} onChangeText={setCustomAlias} error={submitted && !isValidAlias(customAlias)} /><HelperText type="error" visible={submitted && !isValidAlias(customAlias)}>Escribe un alias.</HelperText><Button icon="image-plus" mode="outlined" onPress={async () => { const uri = await pickAndPersistImage(); if (uri) setCustomImage(uri); }}>{customImage ? 'Cambiar logo' : 'Añadir logo'}</Button></>}</Animated.View>}</Section>
    {!isQuick && <Section title="Monto (opcional)"><TextInput mode="outlined" label="Monto" value={amount} keyboardType="decimal-pad" onChangeText={(value) => setAmount(value.replace(',', '.').replace(/[^0-9.]/g, ''))} left={<TextInput.Icon icon="cash" />} /><View style={styles.currencyRow}>{(['CUP', 'MLC', 'USD'] as const).map((item) => <Chip key={item} selected={currency === item} onPress={() => setCurrency(item)}>{item}</Chip>)}</View></Section>}
    <Section title="Diseño"><Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>Tema</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{QR_PRESETS.map((preset) => <Chip key={preset.id} selected={styleId === preset.id} onPress={() => choosePreset(preset.id)} icon="palette-outline">{preset.name}</Chip>)}</ScrollView><Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>Color del QR</Text><ColorPicker colors={FOREGROUND_COLORS} selected={foreground} onSelect={(value) => { setForeground(value); setPayload(''); }} /><Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>Fondo</Text><ColorPicker colors={BACKGROUND_COLORS} selected={background} onSelect={(value) => { setBackground(value); setPayload(''); }} /><Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>Forma de los módulos</Text><View style={styles.shapeRow}>{QR_SHAPES.map((option) => <Pressable key={option.id} onPress={() => { setShape(option.id); setPayload(''); }} style={[styles.shapeOption, { borderColor: shape === option.id ? theme.colors.primary : theme.colors.outlineVariant, backgroundColor: shape === option.id ? theme.colors.primaryContainer : theme.colors.surfaceVariant }]}><MaterialCommunityIcons name={option.icon} size={23} color={shape === option.id ? theme.colors.primary : theme.colors.onSurfaceVariant} /><Text variant="labelMedium">{option.label}</Text></Pressable>)}</View><LogoFrameSelector value={logoFrame} onSelect={(value) => { setLogoFrame(value); setPayload(''); }} /><HelperText type="error" visible={!contrastOk}>El color elegido necesita más contraste para que el QR sea escaneable.</HelperText></Section>
    <Button mode="contained" icon="qrcode" onPress={generate} contentStyle={styles.generate}>Generar vista previa</Button>
  </ScrollView><QrFullScreen visible={previewOpen && !!payload} onClose={closePreview} onEdit={editPreview} qrRef={previewRef} payload={payload} cardAlias={card?.alias ?? ''} recipient={selectedPhone?.alias ?? (customAlias || phoneValue)} foreground={foreground} background={background} accent={getPreset(styleId).accent} logo={logo} shape={shapeConfig.radius} logoFrame={logoFrame} amount={isQuick ? '' : amount} currency={currency} busy={busy} onSave={save} onShare={share} /><Snackbar visible={!!message} onDismiss={() => setMessage('')} duration={3500}>{message}</Snackbar></SafeAreaView>;
}

function ColorPicker({ colors, selected, onSelect }: { colors: string[]; selected: string; onSelect(value: string): void }) { const theme = useTheme(); return <View style={styles.colorPicker}>{colors.map((color) => <Pressable key={color} accessibilityLabel={`Elegir ${color}`} onPress={() => onSelect(color)} style={[styles.swatch, { backgroundColor: color, borderColor: selected === color ? theme.colors.primary : color === '#F8FAFC' ? theme.colors.outline : 'transparent' }]}>{selected === color && <MaterialCommunityIcons name="check" size={19} color={color === '#F8FAFC' || color === '#ECFDF5' || color === '#F0F9FF' || color === '#FFF1F2' ? '#0F172A' : '#FFFFFF'} />}</Pressable>)}</View>; }
function LogoFrameOverlay({ frame, accent, visible }: { frame: LogoFrameId; accent: string; visible: boolean }) {
  if (!visible || frame === 'none') return null;
  return <View pointerEvents="none" style={[styles.logoFrameOverlay, { borderColor: accent }, frame === 'round' && styles.logoFrameRound, frame === 'diamond' && styles.logoFrameDiamond]} />;
}
function LogoFrameSelector({ value, onSelect }: { value: LogoFrameId; onSelect(value: LogoFrameId): void }) {
  const theme = useTheme();
  return <><Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>Marco del logo central</Text><View style={styles.frameRow}>{LOGO_FRAMES.map((option) => <Pressable key={option.id} onPress={() => onSelect(option.id)} style={[styles.frameOption, { borderColor: value === option.id ? theme.colors.primary : theme.colors.outlineVariant, backgroundColor: value === option.id ? theme.colors.primaryContainer : theme.colors.surfaceVariant }]}><MaterialCommunityIcons name={option.icon} size={21} color={value === option.id ? theme.colors.primary : theme.colors.onSurfaceVariant} /><Text variant="labelSmall">{option.label}</Text></Pressable>)}</View></>;
}
function Section({ title, children }: { title: string; children: React.ReactNode }) { const theme = useTheme(); return <View style={[styles.section, { backgroundColor: theme.colors.surface }]}><Text variant="titleMedium" style={styles.bold}>{title}</Text>{children}</View>; }
function QrFullScreen({ visible, onClose, onEdit, qrRef, payload, cardAlias, recipient, foreground, background, accent, logo, shape, logoFrame, amount, currency, busy, onSave, onShare }: { visible: boolean; onClose(): void; onEdit(): void; qrRef: React.RefObject<View | null>; payload: string; cardAlias: string; recipient: string; foreground: string; background: string; accent: string; logo: string | null; shape: number | `${number}%`; logoFrame: LogoFrameId; amount: string; currency: 'CUP' | 'MLC' | 'USD'; busy: boolean; onSave(): void; onShare(): void }) { const theme = useTheme(); return <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}><SafeAreaView style={[styles.modalSafe, { backgroundColor: background }]}><View style={styles.modalHeader}><Button icon="chevron-down" compact onPress={onEdit}>Editar</Button><Text variant="titleMedium" style={styles.bold}>Tu QR está listo</Text><View style={{ width: 74 }} /></View><ScrollView contentContainerStyle={styles.modalContent}><View ref={qrRef} collapsable={false} style={[styles.capture, styles.fullCapture, { backgroundColor: background }]}><View style={[styles.accentLine, { backgroundColor: accent }]} /><Text style={[styles.previewTitle, { color: foreground }]}>Transfermóvil</Text><Text style={[styles.previewAlias, { color: foreground }]}>{cardAlias}</Text><View style={[styles.qrWrap, { backgroundColor: background }]}><StyledQr data={payload} size={QR_SIZE} color={foreground} errorCorrectionLevel="H" pieceBorderRadius={shape} pieceCornerType="rounded" outerEyesOptions={{ borderRadius: shape, color: foreground }} innerEyesOptions={{ borderRadius: shape, color: foreground }} logo={logo ? { href: logo, scale: 0.9, padding: 5 } : undefined} /><LogoFrameOverlay frame={logoFrame} accent={accent} visible={Boolean(logo)} /></View><Text style={[styles.previewPhone, { color: foreground }]}>{recipient}</Text>{amount ? <Text style={[styles.previewAmount, { color: foreground }]}>{amount} {currency}</Text> : null}<Text style={[styles.previewHint, { color: foreground }]}>Escanea para transferir</Text></View><View style={styles.actionRow}><Button mode="contained-tonal" icon="content-save-outline" loading={busy} onPress={onSave} style={styles.action}>Guardar</Button><Button mode="contained" icon="share-variant-outline" loading={busy} onPress={onShare} style={styles.action}>Compartir</Button></View><Text selectable variant="labelSmall" style={[styles.payload, { color: theme.colors.onSurfaceVariant }]}>{payload}</Text></ScrollView></SafeAreaView></Modal>; }
const styles = StyleSheet.create({ safe: { flex: 1 }, center: { justifyContent: 'center', alignItems: 'center' }, content: { padding: 18, paddingBottom: 100, gap: 14 }, title: { fontWeight: '900', letterSpacing: -0.7 }, bold: { fontWeight: '800' }, section: { borderRadius: 24, padding: 16, gap: 11 }, chips: { gap: 8 }, custom: { gap: 2 }, checkbox: { paddingHorizontal: 0 }, colorPicker: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' }, currencyRow: { flexDirection: 'row', gap: 8 }, swatch: { width: 39, height: 39, borderRadius: 20, borderWidth: 3, alignItems: 'center', justifyContent: 'center' }, shapeRow: { flexDirection: 'row', gap: 8 }, shapeOption: { flex: 1, minHeight: 66, borderWidth: 1.5, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 3 }, frameRow: { flexDirection: 'row', gap: 8 }, frameOption: { flex: 1, minHeight: 58, borderWidth: 1.5, borderRadius: 15, alignItems: 'center', justifyContent: 'center', gap: 2 }, logoFrameOverlay: { position: 'absolute', width: 106, height: 106, left: (QR_SIZE - 106) / 2 + 10, top: (QR_SIZE - 106) / 2 + 10, borderWidth: 3, borderRadius: 24 }, logoFrameRound: { borderRadius: 53 }, logoFrameDiamond: { borderRadius: 14, transform: [{ rotate: '45deg' }] }, generate: { height: 54 }, modalSafe: { flex: 1 }, modalHeader: { height: 62, alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', paddingHorizontal: 12 }, modalContent: { padding: 20, paddingTop: 8, gap: 16, alignItems: 'center' }, capture: { padding: 24, borderRadius: 32, alignItems: 'center', overflow: 'hidden' }, fullCapture: { width: '100%' }, accentLine: { position: 'absolute', height: 8, left: 0, right: 0, top: 0 }, previewTitle: { fontSize: 16, fontWeight: '900', letterSpacing: 1.3, textTransform: 'uppercase' }, previewAlias: { fontSize: 26, fontWeight: '900', marginBottom: 18, textAlign: 'center' }, qrWrap: { padding: 10, borderRadius: 22 }, previewPhone: { fontSize: 18, fontWeight: '800', marginTop: 16 }, previewAmount: { fontSize: 25, fontWeight: '900', marginTop: 18 }, previewHint: { fontSize: 12, opacity: 0.72, marginTop: 2 }, actionRow: { flexDirection: 'row', gap: 12, alignSelf: 'stretch' }, action: { flex: 1 }, payload: { textAlign: 'center', lineHeight: 17 }, noCards: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 }, noCardsIcon: { width: 120, height: 120, borderRadius: 42, justifyContent: 'center', alignItems: 'center' }, centerText: { textAlign: 'center' } });
