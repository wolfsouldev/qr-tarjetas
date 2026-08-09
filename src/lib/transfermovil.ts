export const onlyDigits = (value: string) => value.replace(/\D/g, '');
export const normalizeAlias = (value: string) => value.trim().replace(/\s+/g, ' ');
export const isValidCardNumber = (value: string) => onlyDigits(value).length === 16;
export const isValidPhone = (value: string) => onlyDigits(value).length === 8;
export const isValidAlias = (value: string) => normalizeAlias(value).length > 0;
export function buildTransfermovilPayload(cardNumber: string, phone: string) {
  const normalizedCard = onlyDigits(cardNumber); const normalizedPhone = onlyDigits(phone);
  if (normalizedCard.length !== 16) throw new Error('La tarjeta debe tener 16 dígitos.');
  if (normalizedPhone.length !== 8) throw new Error('El teléfono debe tener 8 dígitos.');
  return `TRANSFERMOVIL_ETECSA,TRANSFERENCIA,${normalizedCard},${normalizedPhone}`;
}
export const maskCardNumber = (value: string) => `•••• •••• •••• ${onlyDigits(value).slice(-4)}`;
export function resolveQrLogo(phoneImage: string | null | undefined, cardImage: string | null | undefined) { return phoneImage || cardImage || null; }
