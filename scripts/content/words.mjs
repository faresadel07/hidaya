const MARKS = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u200b-\u200f]/g
/** Consonantal skeleton: letters only, spelling variants folded. */
export const words = (s) =>
  s
    .normalize('NFC')
    .replace(MARKS, '')
    .replace(/صلى الله عليه وسلم|ﷺ/g, '')
    .replace(/السموات/g, 'السماوات')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ئ/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ء/g, '')
    .replace(/[^ا-ي\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
