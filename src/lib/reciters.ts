import { t } from './i18n'

/** Every one of these has been checked: all 6236 ayat are there, and none is cut short. */
export interface Reciter {
  /** Folder of the separate ayat at everyayah.com. */
  id: string
  /** Folder of the whole surahs at mp3quran.net, the same recitation in one file for each surah. */
  whole?: string
  name: string
  style?: string
}
export const RECITERS: readonly Reciter[] = [
  { id: 'Alafasy_128kbps', whole: 'mishary-alafasy/r1', name: t('مشاري العفاسي') },
  { id: 'Husary_128kbps', whole: 'mahmoud-husary/r1', name: t('محمود خليل الحصري') },
  { id: 'Husary_128kbps_Mujawwad', whole: 'mahmoud-husary/r2', name: t('محمود خليل الحصري'), style: t('مجوّد') },
  { id: 'Minshawy_Murattal_128kbps', whole: 'muhammad-minshawi/r1', name: t('محمد صديق المنشاوي') },
  { id: 'Minshawy_Mujawwad_192kbps', whole: 'muhammad-minshawi/r2', name: t('محمد صديق المنشاوي'), style: t('مجوّد') },
  { id: 'Abdul_Basit_Murattal_192kbps', whole: 'abdulbasit-abdulsamad/r3', name: t('عبد الباسط عبد الصمد') },
  { id: 'Abdul_Basit_Mujawwad_128kbps', whole: 'abdulbasit-abdulsamad/r1', name: t('عبد الباسط عبد الصمد'), style: t('مجوّد') },
  { id: 'Mohammad_al_Tablaway_128kbps', whole: 'muhammad-tablawi/r1', name: t('محمد الطبلاوي') },
  { id: 'MaherAlMuaiqly128kbps', whole: 'maher-muaiqly/r1', name: t('ماهر المعيقلي') },
  { id: 'Abdurrahmaan_As-Sudais_192kbps', whole: 'abdulrahman-sudais/r1', name: t('عبد الرحمن السديس') },
  { id: 'Saood_ash-Shuraym_128kbps', whole: 'saud-shuraim/r1', name: t('سعود الشريم') },
  { id: 'Yasser_Ad-Dussary_128kbps', whole: 'yasser-dosari/r1', name: t('ياسر الدوسري') },
  { id: 'Nasser_Alqatami_128kbps', whole: 'nasser-qatami/r1', name: t('ناصر القطامي') },
  { id: 'Abu_Bakr_Ash-Shaatree_128kbps', whole: 'abubakr-shatri/r1', name: t('أبو بكر الشاطري') },
  { id: 'ahmed_ibn_ali_al_ajamy_128kbps', whole: 'ahmad-ajmi/r1', name: t('أحمد العجمي') },
  { id: 'Hudhaify_128kbps', whole: 'ali-hudhaifi/r1', name: t('علي الحذيفي') },
  { id: 'Muhammad_Ayyoub_128kbps', whole: 'muhammad-ayyub/r1', name: t('محمد أيوب') },
  { id: 'Ghamadi_40kbps', whole: 'saad-ghamdi/r1', name: t('سعد الغامدي') },
  { id: 'Ali_Jaber_64kbps', whole: 'ali-jaber/r1', name: t('علي جابر') },
  { id: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps', whole: 'abdullah-juhani/r1', name: t('عبد الله الجهني') },
  { id: 'Salah_Al_Budair_128kbps', whole: 'salah-budair/r1', name: t('صلاح البدير') },
  { id: 'Muhsin_Al_Qasim_192kbps', whole: 'abdulmohsen-qasim/r1', name: t('عبد المحسن القاسم') },
  { id: 'Fares_Abbad_64kbps', whole: 'fares-abbad/r1', name: t('فارس عباد') },
  { id: 'Hani_Rifai_192kbps', whole: 'hani-rifai/r1', name: t('هاني الرفاعي') },
  { id: 'Abdullah_Basfar_192kbps', whole: 'abdullah-basfar/r1', name: t('عبد الله بصفر') },
  { id: 'Muhammad_Jibreel_128kbps', whole: 'muhammad-jibreel/r1', name: t('محمد جبريل') },
  { id: 'Salaah_AbdulRahman_Bukhatir_128kbps', whole: 'salah-bukhatir/r1', name: t('صلاح بو خاطر') },
  { id: 'Ibrahim_Akhdar_32kbps', whole: 'ibrahim-akhdar/r1', name: t('إبراهيم الأخضر') },
  { id: 'Sahl_Yassin_128kbps', whole: 'sahl-yassin/r1', name: t('سهل ياسين') },
  { id: 'Yaser_Salamah_128kbps', whole: 'yasser-salama/r1', name: t('ياسر سلامة') },
  { id: 'Akram_AlAlaqimy_128kbps', whole: 'akram-alaqmi/r1', name: t('أكرم العلاقمي') },
  { id: 'Ali_Hajjaj_AlSuesy_128kbps', whole: 'ali-souissi/r1', name: t('علي حجاج السويسي') },
  { id: 'Muhammad_AbdulKareem_128kbps', whole: 'muhammad-abdulkareem/r1', name: t('محمد عبد الكريم') },
  { id: 'Karim_Mansoori_40kbps', name: t('كريم منصوري') },
  { id: 'aziz_alili_128kbps', name: t('عزيز عليلي') },
  { id: 'Husary_Muallim_128kbps', whole: 'mahmoud-husary/r6', name: t('محمود خليل الحصري'), style: t('معلّم') },
  { id: 'Ayman_Sowaid_64kbps', whole: 'ayman-rushdi-swaid/r1', name: t('أيمن سويد'), style: t('معلّم') },
]
export const reciterOf = (id: string) => RECITERS.find((r) => r.id === id) ?? RECITERS[0]
export const reciterName = (id: string) => {
  const r = reciterOf(id)
  return r.style ? t('{0}، {1}', r.name, r.style) : r.name
}
