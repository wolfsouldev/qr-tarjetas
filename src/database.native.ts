import * as SQLite from 'expo-sqlite';
import { Card, CardInput, CardWithPhones, PhoneAlias, PhoneInput, QrPreferences, QrStyleId } from '@/src/types';
import { normalizeAlias, onlyDigits } from '@/src/lib/transfermovil';

type CardRow = { id: string; alias: string; card_number: string; notes: string; image_uri: string | null; qr_style: QrStyleId; created_at: string; updated_at: string };
type PhoneRow = { id: string; card_id: string; alias: string; phone: string; image_uri: string | null; is_default: number; created_at: string; updated_at: string };
let database: Promise<SQLite.SQLiteDatabase> | null = null;
const id = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const mapCard = (r: CardRow): Card => ({ id: r.id, alias: r.alias, cardNumber: r.card_number, notes: r.notes, imageUri: r.image_uri, qrStyle: r.qr_style, createdAt: r.created_at, updatedAt: r.updated_at });
const mapPhone = (r: PhoneRow): PhoneAlias => ({ id: r.id, cardId: r.card_id, alias: r.alias, phone: r.phone, imageUri: r.image_uri, isDefault: Boolean(r.is_default), createdAt: r.created_at, updatedAt: r.updated_at });

export async function getDatabase() {
  if (!database) database = SQLite.openDatabaseAsync('tarjetas-qr.db');
  const db = await database;
  await db.execAsync(`PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL);
    INSERT INTO schema_version(version) SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM schema_version);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS cards (
      id TEXT PRIMARY KEY NOT NULL, alias TEXT NOT NULL, card_number TEXT NOT NULL UNIQUE,
      notes TEXT NOT NULL DEFAULT '', image_uri TEXT, qr_style TEXT NOT NULL DEFAULT 'azul',
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS phone_aliases (
      id TEXT PRIMARY KEY NOT NULL, card_id TEXT NOT NULL, alias TEXT NOT NULL, phone TEXT NOT NULL,
      image_uri TEXT, is_default INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
      FOREIGN KEY(card_id) REFERENCES cards(id) ON DELETE CASCADE, UNIQUE(card_id, phone)
    );
    CREATE INDEX IF NOT EXISTS idx_phone_card ON phone_aliases(card_id);`);
  return db;
}

export async function listCards(): Promise<CardWithPhones[]> {
  const db = await getDatabase();
  const cards = await db.getAllAsync<CardRow>('SELECT * FROM cards ORDER BY updated_at DESC');
  const phones = await db.getAllAsync<PhoneRow>('SELECT * FROM phone_aliases ORDER BY is_default DESC, alias COLLATE NOCASE');
  return cards.map((row) => ({ ...mapCard(row), phones: phones.filter((p) => p.card_id === row.id).map(mapPhone) }));
}

export async function createCard(input: CardInput) {
  const db = await getDatabase(); const now = new Date().toISOString(); const cardId = id();
  await db.runAsync('INSERT INTO cards(id, alias, card_number, notes, image_uri, qr_style, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', cardId, normalizeAlias(input.alias), onlyDigits(input.cardNumber), input.notes?.trim() ?? '', input.imageUri ?? null, input.qrStyle ?? 'azul', now, now);
  return cardId;
}
export async function updateCard(cardId: string, input: CardInput) {
  const db = await getDatabase();
  await db.runAsync('UPDATE cards SET alias=?, card_number=?, notes=?, image_uri=?, qr_style=?, updated_at=? WHERE id=?', normalizeAlias(input.alias), onlyDigits(input.cardNumber), input.notes?.trim() ?? '', input.imageUri ?? null, input.qrStyle ?? 'azul', new Date().toISOString(), cardId);
}
export async function deleteCard(cardId: string) { const db = await getDatabase(); await db.runAsync('DELETE FROM cards WHERE id=?', cardId); }

export async function createPhone(cardId: string, input: PhoneInput) {
  const db = await getDatabase(); const now = new Date().toISOString(); const phoneId = id();
  const count = await db.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM phone_aliases WHERE card_id=?', cardId);
  const makeDefault = input.isDefault || !count?.total;
  await db.withTransactionAsync(async () => {
    if (makeDefault) await db.runAsync('UPDATE phone_aliases SET is_default=0 WHERE card_id=?', cardId);
    await db.runAsync('INSERT INTO phone_aliases(id, card_id, alias, phone, image_uri, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', phoneId, cardId, normalizeAlias(input.alias), onlyDigits(input.phone), input.imageUri ?? null, makeDefault ? 1 : 0, now, now);
    await db.runAsync('UPDATE cards SET updated_at=? WHERE id=?', now, cardId);
  });
  return phoneId;
}
export async function updatePhone(phoneId: string, cardId: string, input: PhoneInput) {
  const db = await getDatabase(); const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    if (input.isDefault) await db.runAsync('UPDATE phone_aliases SET is_default=0 WHERE card_id=?', cardId);
    await db.runAsync('UPDATE phone_aliases SET alias=?, phone=?, image_uri=?, is_default=?, updated_at=? WHERE id=?', normalizeAlias(input.alias), onlyDigits(input.phone), input.imageUri ?? null, input.isDefault ? 1 : 0, now, phoneId);
    await db.runAsync('UPDATE cards SET updated_at=? WHERE id=?', now, cardId);
  });
}
export async function deletePhone(phoneId: string, cardId: string) {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    const removed = await db.getFirstAsync<PhoneRow>('SELECT * FROM phone_aliases WHERE id=?', phoneId);
    await db.runAsync('DELETE FROM phone_aliases WHERE id=?', phoneId);
    if (removed?.is_default) {
      const replacement = await db.getFirstAsync<{ id: string }>('SELECT id FROM phone_aliases WHERE card_id=? ORDER BY created_at LIMIT 1', cardId);
      if (replacement) await db.runAsync('UPDATE phone_aliases SET is_default=1 WHERE id=?', replacement.id);
    }
    await db.runAsync('UPDATE cards SET updated_at=? WHERE id=?', new Date().toISOString(), cardId);
  });
}

const QR_PREFERENCES_KEY = 'qr_preferences';
export async function getQrPreferences(): Promise<QrPreferences | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key=?', QR_PREFERENCES_KEY);
  if (!row) return null;
  try { return JSON.parse(row.value) as QrPreferences; } catch { return null; }
}
export async function saveQrPreferences(preferences: QrPreferences) {
  const db = await getDatabase();
  await db.runAsync('INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', QR_PREFERENCES_KEY, JSON.stringify(preferences));
}
