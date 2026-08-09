import { CardInput, CardWithPhones, PhoneInput, QrPreferences } from '@/src/types';
import { normalizeAlias, onlyDigits } from '@/src/lib/transfermovil';

const CARDS_KEY = 'aserepay_cards';
const QR_PREFERENCES_KEY = 'aserepay_qr_preferences';

const readCards = (): CardWithPhones[] => {
  try {
    return JSON.parse(globalThis.localStorage.getItem(CARDS_KEY) ?? '[]') as CardWithPhones[];
  } catch {
    return [];
  }
};

const writeCards = (cards: CardWithPhones[]) => globalThis.localStorage.setItem(CARDS_KEY, JSON.stringify(cards));
const id = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export async function listCards() {
  return readCards();
}

export async function createCard(input: CardInput) {
  const now = new Date().toISOString();
  const card: CardWithPhones = {
    id: id(),
    alias: normalizeAlias(input.alias),
    cardNumber: onlyDigits(input.cardNumber),
    notes: input.notes?.trim() ?? '',
    imageUri: input.imageUri ?? null,
    qrStyle: input.qrStyle ?? 'azul',
    createdAt: now,
    updatedAt: now,
    phones: [],
  };
  writeCards([card, ...readCards()]);
  return card.id;
}

export async function updateCard(cardId: string, input: CardInput) {
  const now = new Date().toISOString();
  writeCards(readCards().map((card) => card.id === cardId ? {
    ...card,
    alias: normalizeAlias(input.alias),
    cardNumber: onlyDigits(input.cardNumber),
    notes: input.notes?.trim() ?? '',
    imageUri: input.imageUri ?? null,
    qrStyle: input.qrStyle ?? 'azul',
    updatedAt: now,
  } : card));
}

export async function deleteCard(cardId: string) {
  writeCards(readCards().filter((card) => card.id !== cardId));
}

export async function createPhone(cardId: string, input: PhoneInput) {
  const now = new Date().toISOString();
  const phoneId = id();
  writeCards(readCards().map((card) => {
    if (card.id !== cardId) return card;
    const makeDefault = Boolean(input.isDefault) || card.phones.length === 0;
    return { ...card, updatedAt: now, phones: [...card.phones.map((phone) => makeDefault ? { ...phone, isDefault: false } : phone), {
      id: phoneId,
      cardId,
      alias: normalizeAlias(input.alias),
      phone: onlyDigits(input.phone),
      imageUri: input.imageUri ?? null,
      isDefault: makeDefault,
      createdAt: now,
      updatedAt: now,
    }] };
  }));
  return phoneId;
}

export async function updatePhone(phoneId: string, cardId: string, input: PhoneInput) {
  const now = new Date().toISOString();
  writeCards(readCards().map((card) => {
    if (card.id !== cardId) return card;
    return { ...card, updatedAt: now, phones: card.phones.map((phone) => phone.id === phoneId ? {
      ...phone,
      alias: normalizeAlias(input.alias),
      phone: onlyDigits(input.phone),
      imageUri: input.imageUri ?? null,
      isDefault: Boolean(input.isDefault),
      updatedAt: now,
    } : input.isDefault ? { ...phone, isDefault: false } : phone) };
  }));
}

export async function deletePhone(phoneId: string, cardId: string) {
  writeCards(readCards().map((card) => {
    if (card.id !== cardId) return card;
    const phones = card.phones.filter((phone) => phone.id !== phoneId);
    if (phones.length && !phones.some((phone) => phone.isDefault)) phones[0].isDefault = true;
    return { ...card, phones, updatedAt: new Date().toISOString() };
  }));
}

export async function getQrPreferences(): Promise<QrPreferences | null> {
  try {
    const value = globalThis.localStorage.getItem(QR_PREFERENCES_KEY);
    return value ? JSON.parse(value) as QrPreferences : null;
  } catch {
    return null;
  }
}

export async function saveQrPreferences(preferences: QrPreferences) {
  globalThis.localStorage.setItem(QR_PREFERENCES_KEY, JSON.stringify(preferences));
}
