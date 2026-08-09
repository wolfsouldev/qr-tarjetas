import { buildTransfermovilPayload, isValidAlias, isValidCardNumber, isValidPhone, maskCardNumber, normalizeAlias, onlyDigits, resolveQrLogo } from '@/src/lib/transfermovil';
import { hasSafeContrast } from '@/src/lib/qr-styles';

describe('Transfermóvil', () => {
  it('construye exactamente el payload requerido', () => {
    expect(buildTransfermovilPayload('9760 0390 0202 3322', '55 432 291')).toBe('TRANSFERMOVIL_ETECSA,TRANSFERENCIA,9760039002023322,55432291');
  });
  it('rechaza números con longitudes incorrectas', () => {
    expect(() => buildTransfermovilPayload('123', '55432291')).toThrow('16 dígitos');
    expect(() => buildTransfermovilPayload('9760039002023322', '123')).toThrow('8 dígitos');
  });
  it('normaliza y valida los campos cubanos', () => {
    expect(onlyDigits('55-432-291')).toBe('55432291');
    expect(normalizeAlias('  Mamá   casa ')).toBe('Mamá casa');
    expect(isValidCardNumber('9760039002023322')).toBe(true);
    expect(isValidPhone('55432291')).toBe(true);
    expect(isValidAlias('   ')).toBe(false);
  });
  it('enmascara la tarjeta y prioriza el logo del alias', () => {
    expect(maskCardNumber('9760039002023322')).toBe('•••• •••• •••• 3322');
    expect(resolveQrLogo('phone.jpg', 'card.jpg')).toBe('phone.jpg');
    expect(resolveQrLogo(null, 'card.jpg')).toBe('card.jpg');
  });
  it('solo acepta combinaciones de color con contraste seguro', () => {
    expect(hasSafeContrast('#082F49', '#F0F9FF')).toBe(true);
    expect(hasSafeContrast('#FFFFFF', '#F0F9FF')).toBe(false);
    expect(hasSafeContrast('azul', '#FFFFFF')).toBe(false);
  });
});
