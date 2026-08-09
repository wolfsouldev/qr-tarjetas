import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CardInput, CardWithPhones, PhoneInput } from '@/src/types';
import * as db from '@/src/database';
import { deleteManagedImage } from '@/src/lib/images';

type ContextValue = { cards: CardWithPhones[]; loading: boolean; error: string | null; refresh(): Promise<void>; addCard(input: CardInput): Promise<string>; editCard(id: string, input: CardInput): Promise<void>; removeCard(id: string): Promise<void>; addPhone(cardId: string, input: PhoneInput): Promise<string>; editPhone(id: string, cardId: string, input: PhoneInput): Promise<void>; removePhone(id: string, cardId: string): Promise<void>; };
const CardsContext = createContext<ContextValue | null>(null);
const friendlyError = (error: unknown) => String(error).includes('UNIQUE') ? 'Ese número ya está guardado.' : error instanceof Error ? error.message : 'Ocurrió un error inesperado.';

export function CardsProvider({ children }: PropsWithChildren) {
  const [cards, setCards] = useState<CardWithPhones[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => { try { setCards(await db.listCards()); setError(null); } catch (e) { setError(friendlyError(e)); } finally { setLoading(false); } }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const run = useCallback(async <T,>(work: () => Promise<T>) => { try { const result = await work(); await refresh(); return result; } catch (e) { throw new Error(friendlyError(e)); } }, [refresh]);
  const value = useMemo<ContextValue>(() => ({ cards, loading, error, refresh,
    addCard: (input) => run(() => db.createCard(input)),
    editCard: (id, input) => run(async () => { const old = cards.find((c) => c.id === id); await db.updateCard(id, input); if (old?.imageUri !== input.imageUri) await deleteManagedImage(old?.imageUri); }),
    removeCard: (id) => run(async () => { const old = cards.find((c) => c.id === id); await db.deleteCard(id); await Promise.all([deleteManagedImage(old?.imageUri), ...(old?.phones.map((p) => deleteManagedImage(p.imageUri)) ?? [])]); }),
    addPhone: (cardId, input) => run(() => db.createPhone(cardId, input)),
    editPhone: (id, cardId, input) => run(async () => { const old = cards.find((c) => c.id === cardId)?.phones.find((p) => p.id === id); await db.updatePhone(id, cardId, input); if (old?.imageUri !== input.imageUri) await deleteManagedImage(old?.imageUri); }),
    removePhone: (id, cardId) => run(async () => { const old = cards.find((c) => c.id === cardId)?.phones.find((p) => p.id === id); await db.deletePhone(id, cardId); await deleteManagedImage(old?.imageUri); }),
  }), [cards, loading, error, refresh, run]);
  return <CardsContext.Provider value={value}>{children}</CardsContext.Provider>;
}
export function useCards() { const value = useContext(CardsContext); if (!value) throw new Error('useCards debe usarse dentro de CardsProvider'); return value; }
