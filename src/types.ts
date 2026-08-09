export type QrStyleId = 'azul' | 'menta' | 'noche' | 'coral' | 'violeta' | 'oro' | 'bosque' | 'cielo';
export type QrShapeId = 'square' | 'soft' | 'round';
export type LogoFrameId = 'none' | 'round' | 'soft' | 'diamond';
export interface QrPreferences { cardId: string | null; phoneId: string | null; styleId: QrStyleId; foreground: string; background: string; shape: QrShapeId; amount?: string; currency?: 'CUP' | 'MLC' | 'USD'; logoFrame?: LogoFrameId; }
export interface Card { id: string; alias: string; cardNumber: string; notes: string; imageUri: string | null; qrStyle: QrStyleId; createdAt: string; updatedAt: string; }
export interface PhoneAlias { id: string; cardId: string; alias: string; phone: string; imageUri: string | null; isDefault: boolean; createdAt: string; updatedAt: string; }
export interface CardWithPhones extends Card { phones: PhoneAlias[]; }
export interface CardInput { alias: string; cardNumber: string; notes?: string; imageUri?: string | null; qrStyle?: QrStyleId; }
export interface PhoneInput { alias: string; phone: string; imageUri?: string | null; isDefault?: boolean; }
