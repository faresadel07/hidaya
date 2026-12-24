// What each dhikr is and where its wording and authentication come from.
// `db`   = item number in Seen-Arabic/Morning-And-Evening-Adhkar-DB (Hisn al-Muslim text)
// `hisn` = [chapter, item id] on hisnmuslim.com
// `enc`  = hadith id on HadeethEnc.com (grade and takhrij are read from there, never typed)
// `cut`  = [first words, last words] when only part of the source text is the dhikr itself
// `text` = fully vocalised wording; build-content checks it letter by letter against the source
// `tally` = the hadith states the count without spelling out the phrase
// `ayat` = Quran range, always taken from the verified mushaf text
const QULS = [
  { id: 'ikhlas', ayat: [112, 1, 4], basmala: true },
  { id: 'falaq', ayat: [113, 1, 5], basmala: true },
  { id: 'nas', ayat: [114, 1, 6], basmala: true },
]
const QULS_SRC = { takhrij: 'رواه أبو داود (5082) والترمذي (3575)', grade: 'حسن', verify: { db: 4 } }
const quls = (repeat, extra) => QULS.map((q) => ({ ...q, repeat, ...extra }))
const kursi = { id: 'kursi', ayat: [2, 255, 255], repeat: 1 }

export const SETS = [
  {
    id: 'morning', title: 'أذكار الصباح', hint: 'من طلوع الفجر',
    items: [
      { ...kursi, fadl: 'من قالها حين يصبح أُجير من الجن حتى يمسي', takhrij: 'رواه النسائي والطبراني والحاكم', grade: 'صححه الألباني في صحيح الترغيب', verify: { db: 2 } },
      ...quls(3, { ...QULS_SRC, fadl: 'من قالها ثلاث مرات حين يصبح وحين يمسي كفته من كل شيء' }),
      { id: 'asbahna', db: 7, enc: '3008', repeat: 1, text: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ' },
      { id: 'bika-asbahna', db: 9, enc: '5490', repeat: 1 },
      { id: 'sayyid', db: 11, enc: '5503', repeat: 1, fadl: 'سيد الاستغفار، من قالها من النهار موقنًا بها فمات من يومه قبل أن يمسي فهو من أهل الجنة' },
      { id: 'afiyah', db: 18, enc: '5485', repeat: 1 },
      { id: 'alim-ghayb', db: 19, reading: ['وَشَرَكِهِ', 'وَشِرْكِهِ'], enc: '3006', repeat: 1 },
      { id: 'bismillah', db: 20, enc: '6093', repeat: 3, fadl: 'من قالها ثلاثًا إذا أصبح وثلاثًا إذا أمسى لم يضره شيء' },
      { id: 'raditu', db: 21, repeat: 3, takhrij: 'رواه أحمد (18967) وأبو داود والترمذي (3389)', grade: 'حسّنه الترمذي وابن باز، وضعّفه الألباني' },
      { id: 'ya-hayy', db: 22, repeat: 1, takhrij: 'رواه الحاكم (1/545)', grade: 'صححه الحاكم ووافقه الذهبي' },
      { id: 'fitrah', db: 25, repeat: 1, takhrij: 'رواه أحمد (15360)', grade: 'صحيح الجامع للألباني' },
      { id: 'ilm', db: 27, repeat: 1, takhrij: 'رواه ابن ماجه (925)', grade: 'حسّن إسناده الأرناؤوط' },
      { id: 'adada-khalqih', db: 31, enc: '5508', repeat: 3 },
      { id: 'tahlil-10', db: 28, enc: '5517', repeat: 10, fadl: 'من قالها عشر مرار كان كمن أعتق أربعة أنفس من ولد إسماعيل' },
      { id: 'subhan-100', db: 34, enc: '5402', repeat: 100, fadl: 'من قالها مئة مرة حين يصبح وحين يمسي لم يأت أحد يوم القيامة بأفضل مما جاء به إلا أحد قال مثل ما قال أو زاد عليه' },
    ],
  },
  {
    id: 'evening', title: 'أذكار المساء', hint: 'من بعد العصر',
    items: [
      { ...kursi, fadl: 'من قالها حين يمسي أُجير من الجن حتى يصبح', takhrij: 'رواه النسائي والطبراني والحاكم', grade: 'صححه الألباني في صحيح الترغيب', verify: { db: 2 } },
      { id: 'baqarah-end', ayat: [2, 285, 286], repeat: 1, fadl: 'من قرأ بالآيتين من آخر سورة البقرة في ليلة كفتاه', takhrij: 'رواه البخاري (4008) ومسلم (807)', grade: 'صحيح', verify: { db: 3 } },
      ...quls(3, { ...QULS_SRC, fadl: 'من قالها ثلاث مرات حين يصبح وحين يمسي كفته من كل شيء' }),
      { id: 'amsayna', db: 8, enc: '3008', repeat: 1, text: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ' },
      { id: 'bika-amsayna', db: 10, enc: '5490', repeat: 1, text: 'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ' },
      { id: 'sayyid', db: 11, enc: '5503', repeat: 1, fadl: 'سيد الاستغفار، من قالها من الليل وهو موقن بها فمات قبل أن يصبح فهو من أهل الجنة' },
      { id: 'afiyah', db: 18, enc: '5485', repeat: 1 },
      { id: 'alim-ghayb', db: 19, reading: ['وَشَرَكِهِ', 'وَشِرْكِهِ'], enc: '3006', repeat: 1 },
      { id: 'bismillah', db: 20, enc: '6093', repeat: 3, fadl: 'من قالها ثلاثًا إذا أصبح وثلاثًا إذا أمسى لم يضره شيء' },
      { id: 'kalimat', db: 30, enc: '5932', repeat: 3, fadl: 'من قالها حين يمسي ثلاث مرات لم تضره حُمَةٌ تلك الليلة', takhrij: 'رواه أحمد (7898)، وأصله في صحيح مسلم' },
      { id: 'raditu', db: 21, repeat: 3, takhrij: 'رواه أحمد (18967) وأبو داود والترمذي (3389)', grade: 'حسّنه الترمذي وابن باز، وضعّفه الألباني' },
      { id: 'ya-hayy', db: 22, repeat: 1, takhrij: 'رواه الحاكم (1/545)', grade: 'صححه الحاكم ووافقه الذهبي' },
      { id: 'fitrah-pm', db: 26, repeat: 1, text: 'أَمْسَيْنَا عَلَى فِطْرَةِ الْإِسْلَامِ، وَعَلَى كَلِمَةِ الْإِخْلَاصِ، وَعَلَى دِينِ نَبِيِّنَا مُحَمَّدٍ ﷺ، وَعَلَى مِلَّةِ أَبِينَا إِبْرَاهِيمَ، حَنِيفًا مُسْلِمًا وَمَا كَانَ مِنَ الْمُشْرِكِينَ', takhrij: 'رواه أحمد (15360)', grade: 'صحيح الجامع للألباني' },
      { id: 'tahlil-10', db: 28, enc: '5517', repeat: 10, fadl: 'من قالها عشر مرار كان كمن أعتق أربعة أنفس من ولد إسماعيل' },
      { id: 'subhan-100', db: 34, enc: '5402', repeat: 100, fadl: 'من قالها مئة مرة حين يصبح وحين يمسي لم يأت أحد يوم القيامة بأفضل مما جاء به إلا أحد قال مثل ما قال أو زاد عليه' },
    ],
  },
  {
    id: 'prayer', title: 'بعد الصلاة', hint: 'عقب السلام من الفريضة',
    items: [
      { id: 'istighfar-3', hisn: [25, 66], cut: ['أستغفر', 'الله'], enc: '10947', repeat: 3 },
      { id: 'salam', hisn: [25, 66], cut: ['اللهم', 'والإكرام'], enc: '10947', repeat: 1 },
      { id: 'la-mania', hisn: [25, 67], enc: '65102', repeat: 1 },
      { id: 'mukhlisin', hisn: [25, 68], enc: '6203', repeat: 1 },
      { id: 'tasbih-33', tally: true, hisn: [25, 69], cut: ['سبحان', 'الله'], enc: '10948', repeat: 33 },
      { id: 'tahmid-33', tally: true, hisn: [25, 69], text: 'الْحَمْدُ لِلَّهِ', enc: '10948', repeat: 33 },
      { id: 'takbir-33', tally: true, hisn: [25, 69], text: 'اللَّهُ أَكْبَرُ', enc: '10948', repeat: 33 },
      { id: 'tahlil-1', hisn: [25, 69], cut: ['لا إله إلا الله', 'قدير'], enc: '10948', repeat: 1, fadl: 'تمام المئة، غُفرت خطاياه وإن كانت مثل زبد البحر' },
      { ...kursi, takhrij: 'رواه النسائي في عمل اليوم والليلة (100)', grade: 'صحيح الجامع للألباني', verify: { hisn: [25, 71] } },
      ...quls(1, { takhrij: 'رواه أبو داود (1523) والنسائي (1336)', grade: 'صحيح', verify: { hisn: [25, 70] } }),
    ],
  },
  {
    id: 'sleep', title: 'أذكار النوم', hint: 'حين تأوي إلى فراشك',
    items: [
      { ...kursi, takhrij: 'رواه البخاري (2311)', grade: 'صحيح', fadl: 'لن يزال عليك من الله حافظ ولا يقربك شيطان حتى تصبح', verify: { hisn: [28, 100] } },
      { id: 'baqarah-end', ayat: [2, 285, 286], repeat: 1, fadl: 'من قرأ بالآيتين من آخر سورة البقرة في ليلة كفتاه', takhrij: 'رواه البخاري (4008) ومسلم (807)', grade: 'صحيح', verify: { hisn: [28, 101] } },
      ...quls(3, { fadl: 'يجمع كفيه ثم ينفث فيهما ويقرأ، ثم يمسح بهما ما استطاع من جسده', takhrij: 'رواه البخاري (5017)', grade: 'صحيح', verify: { hisn: [28, 99] } }),
      { id: 'wadatu', hisn: [28, 102], enc: '6034', repeat: 1 },
      { id: 'khalaqta', hisn: [28, 103], enc: '65912', repeat: 1 },
      { id: 'amutu', hisn: [28, 105], enc: '65913', repeat: 1 },
      { id: 'rabb-samawat', hisn: [28, 107], enc: '6335', repeat: 1 },
      { id: 'atamana', hisn: [28, 108], enc: '5882', repeat: 1 },
      { id: 'aslamtu', hisn: [28, 111], enc: '65911', repeat: 1 },
    ],
  },
  {
    id: 'duas', title: 'أدعية اليوم', hint: 'لكل حال دعاء',
    items: [
      { id: 'home-out', when: 'عند الخروج من المنزل', hisn: [10, 16], enc: '3504', text: 'بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', repeat: 1 },
      { id: 'mosque-in', when: 'عند دخول المسجد', enc: '65092', cut: ['اللهم افتح', 'رحمتك'], repeat: 1 },
      { id: 'mosque-out', when: 'عند الخروج من المسجد', enc: '65092', cut: ['اللهم إني', 'فضلك'], repeat: 1 },
      { id: 'karb', when: 'عند الكرب', hisn: [35, 122], enc: '5141', repeat: 1 },
      { id: 'yunus', when: 'دعوة ذي النون', hisn: [35, 124], enc: '65919', repeat: 1 },
      { id: 'musibah', when: 'عند المصيبة', hisn: [53, 154], enc: '65772', repeat: 1 },
      { id: 'dayn', when: 'لقضاء الدين', hisn: [41, 136], enc: '5884', text: 'اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ', repeat: 1 },
      { id: 'shifa', when: 'للمريض', enc: '5542', cut: ['أذهب', 'سقما'], repeat: 1 },
      { id: 'rain', when: 'إذا نزل المطر', hisn: [64, 172], enc: '65527', repeat: 1 },
      { id: 'after-rain', when: 'بعد المطر', hisn: [65, 173], enc: '65010', repeat: 1 },
      { id: 'wind', when: 'إذا هبت الريح', hisn: [61, 167], enc: '8956', repeat: 1 },
      { id: 'iftar', when: 'عند الإفطار', hisn: [68, 176], enc: '65511', repeat: 1 },
      { id: 'food', when: 'بعد الطعام', hisn: [70, 180], enc: '5431', repeat: 1 },
      { id: 'majlis', when: 'كفارة المجلس', hisn: [85, 196], enc: '66257', repeat: 1 },
      { id: 'travel', when: 'دعاء السفر', hisn: [96, 207], cut: ['اللهم إنا نسألك', 'والأهل'], enc: '6003', takhrij: 'رواه مسلم', repeat: 1 },
      { id: 'huda', when: 'دعاء جامع', enc: '3596', cut: ['اللهم', 'والغنى'], repeat: 1 },
      { id: 'zawal', when: 'لدوام النعمة', enc: '5488', cut: ['اللهم', 'سخطك'], repeat: 1 },
      { id: 'aslih', when: 'لصلاح الدين والدنيا', enc: '5482', cut: ['اللهم', 'شر'], repeat: 1 },
    ],
  },
]

export const HADITH_IDS = `3053 3127 3135 3157 3219 3298 3361 3365 3574 3584 3596 3701 3718 3719 3762 3777 3779 4177 4308 4318
4319 4559 4704 4709 4717 4809 4939 5326 5332 5341 5343 5354 5437 5449 5488 5497 5502 5517 5658 5787 5797 5800 5803 5808 5814
5915 6103 6259 6331 6469 8350 10101 10113 10404 65004 65092 65566 65735 65928 65991 66068 66219 66221 66223 66225 66245 66524
5913 5516 5507 6211 5475 5508 65905 10948`.split(/\s+/)
