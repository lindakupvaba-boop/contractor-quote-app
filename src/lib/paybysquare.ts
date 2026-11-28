import { encode, PaymentOptions, CurrencyCode } from 'bysquare/pay';
import QRCode from 'qrcode';

/** PAY by square QR (Slovak banking standard) as PNG bytes, or null when the data is not suitable. */
export async function payBySquarePng(input: {
  iban: string; swift?: string; amount: number; currency: string; variableSymbol?: string;
  dueDate?: string; note?: string; beneficiary: string;
}): Promise<Uint8Array | null> {
  if (!input.iban || input.amount <= 0 || input.currency !== 'EUR') return null;
  try {
    const payload = encode({
      payments: [
        {
          type: PaymentOptions.PaymentOrder,
          amount: input.amount,
          currencyCode: CurrencyCode.EUR,
          variableSymbol: input.variableSymbol?.replace(/\D/g, '').slice(0, 10) || undefined,
          paymentDueDate: input.dueDate?.replace(/-/g, ''),
          paymentNote: input.note?.slice(0, 140),
          bankAccounts: [{ iban: input.iban, bic: input.swift || undefined }],
          beneficiary: { name: input.beneficiary.slice(0, 70) },
        },
      ],
    });
    const dataUrl = await QRCode.toDataURL(payload, { errorCorrectionLevel: 'M', margin: 1, width: 320 });
    return Uint8Array.from(Buffer.from(dataUrl.split(',')[1], 'base64'));
  } catch (err) {
    console.error('PAY by square failed', err);
    return null;
  }
}
