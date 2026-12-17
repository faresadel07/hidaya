export interface Verse {
  text: string // short, beautiful excerpt for the card
  surah: string // surah name
  ayah: string // ayah number (Arabic digits)
  global: number // global ayah number 1..6236 (for audio)
}

// Curated uplifting verses. `global` is verified against the alquran.cloud
// index so the reciter audio plays the correct ayah for every one of them.
export const VERSES: Verse[] = [
  { text: 'وَاذْكُر رَّبَّكَ إِذَا نَسِيتَ', surah: 'الكهف', ayah: '٢٤', global: 2164 },
  { text: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ', surah: 'الرعد', ayah: '٢٨', global: 1735 },
  { text: 'فَاذْكُرُونِي أَذْكُرْكُمْ', surah: 'البقرة', ayah: '١٥٢', global: 159 },
  { text: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا', surah: 'الشرح', ayah: '٥', global: 6095 },
  { text: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا', surah: 'الشرح', ayah: '٦', global: 6096 },
  { text: 'ادْعُونِي أَسْتَجِبْ لَكُمْ', surah: 'غافر', ayah: '٦٠', global: 4193 },
  { text: 'لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ', surah: 'الزمر', ayah: '٥٣', global: 4111 },
  { text: 'وَلَا تَهِنُوا وَلَا تَحْزَنُوا', surah: 'آل عمران', ayah: '١٣٩', global: 432 },
  { text: 'وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ', surah: 'البقرة', ayah: '١٨٦', global: 193 },
  { text: 'وَالَّذِينَ جَاهَدُوا فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا', surah: 'العنكبوت', ayah: '٦٩', global: 3409 },
  { text: 'وَاصْبِرُوا ۚ إِنَّ اللَّهَ مَعَ الصَّابِرِينَ', surah: 'الأنفال', ayah: '٤٦', global: 1206 },
  { text: 'وَمَا تَوْفِيقِي إِلَّا بِاللَّهِ', surah: 'هود', ayah: '٨٨', global: 1561 },
  { text: 'وَقُل رَّبِّ زِدْنِي عِلْمًا', surah: 'طه', ayah: '١١٤', global: 2462 },
  { text: 'فَإِذَا عَزَمْتَ فَتَوَكَّلْ عَلَى اللَّهِ', surah: 'آل عمران', ayah: '١٥٩', global: 452 },
  { text: 'وَمَن يُؤْمِن بِاللَّهِ يَهْدِ قَلْبَهُ', surah: 'التغابن', ayah: '١١', global: 5210 },
]

export function randomVerseIndex(exclude = -1): number {
  if (VERSES.length <= 1) return 0
  let i = exclude
  while (i === exclude) i = Math.floor(Math.random() * VERSES.length)
  return i
}
