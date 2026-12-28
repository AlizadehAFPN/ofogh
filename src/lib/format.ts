/** Persian digits and number formatting. */

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** ASCII digits to Persian digits. */
export function faDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

/** Persian and Arabic digits to ASCII, for reading what a person typed. */
export function latinDigits(text: string): string {
  return text
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/** 1234567 as "۱٬۲۳۴٬۵۶۷". */
export function faNumber(value: number): string {
  const [whole, fraction] = String(Math.abs(value)).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return faDigits(`${value < 0 ? '−' : ''}${grouped}${fraction ? `٫${fraction}` : ''}`);
}

/** Folds spellings a Persian keyboard mixes up, so searching for one finds the other. */
export function foldText(text: string): string {
  return latinDigits(text)
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ۀة]/g, 'ه')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
