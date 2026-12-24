"""Builds src/data/cities.ts from GeoNames (CC BY 4.0) plus the World Magnetic Model.
Usage: python scripts/content/cities.py path/to/cities15000.txt"""
import sys, json, unicodedata
from pygeomag import GeoMag
RAW = """
JO|Amman=عمّان;Az Zarqa'|Zarqa=الزرقاء;Irbid=إربد;Russeifa=الرصيفة;As Salt=السلط;Aqaba=العقبة;Al Mafraq=المفرق;Madaba=مادبا;Jarash=جرش;Karak City=الكرك;At Tafilah=الطفيلة;Ma'an=معان;Ajlun|`Ajlun=عجلون;Ar Ramtha=الرمثا
PS|Jerusalem=القدس;Gaza=غزة;Khan Yunis=خان يونس;Rafah=رفح;Hebron=الخليل;Nablus=نابلس;Ramallah=رام الله;Bethlehem=بيت لحم;Jenin=جنين;Tulkarm=طولكرم;Jericho=أريحا;Qalqilyah=قلقيلية
SA|Mecca|Makkah=مكة المكرمة;Medina=المدينة المنورة;Riyadh=الرياض;Jeddah=جدة;Dammam=الدمام;Khobar|Al Khobar=الخبر;Ta'if|Ta’if=الطائف;Tabuk=تبوك;Buraydah=بريدة;Abha=أبها;Khamis Mushait=خميس مشيط;Ha'il|Ha’il=حائل;Jizan|Jazan=جازان;Najran=نجران;Yanbu=ينبع;Al Hufuf|Hofuf=الهفوف;Sakakah|Sakaka=سكاكا;Arar=عرعر;Jubail|Al Jubayl=الجبيل
EG|Cairo=القاهرة;Alexandria=الإسكندرية;Giza=الجيزة;Port Said=بورسعيد;Suez=السويس;Al Mansurah=المنصورة;Tanta=طنطا;Asyut=أسيوط;Luxor=الأقصر;Aswan=أسوان;Ismailia=الإسماعيلية;Zagazig=الزقازيق
SY|Damascus=دمشق;Aleppo=حلب;Homs=حمص;Hama|Hamah=حماة;Latakia=اللاذقية;Dar`a|Dar'a=درعا;Deir ez-Zor=دير الزور;Idlib=إدلب;Tartus=طرطوس
LB|Beirut=بيروت;Tripoli|Ra's Bayrut=طرابلس الشام;Sidon=صيدا;Tyre=صور
IQ|Baghdad=بغداد;Basrah=البصرة;Mosul=الموصل;Erbil=أربيل;Kirkuk=كركوك;An Najaf|Najaf=النجف;Karbala=كربلاء
AE|Dubai=دبي;Abu Dhabi=أبوظبي;Sharjah=الشارقة;Al Ain City|Al Ain=العين;Ajman City|Ajman=عجمان;Ras Al Khaimah City|Ras Al Khaimah=رأس الخيمة
QA|Doha=الدوحة
KW|Kuwait City=مدينة الكويت;Al Jahra'|Al Jahra=الجهراء
BH|Manama=المنامة
OM|Muscat=مسقط;Salalah=صلالة;Sohar=صحار
YE|Sanaa=صنعاء;Aden=عدن;Taiz|Ta`izz=تعز;Mukalla|Al Mukalla=المكلا
SD|Khartoum=الخرطوم;Omdurman=أم درمان;Port Sudan=بورتسودان
LY|Tripoli=طرابلس;Benghazi=بنغازي;Misratah|Misrata=مصراتة
TN|Tunis=تونس;Sfax=صفاقس;Sousse=سوسة
DZ|Algiers=الجزائر;Oran=وهران;Constantine=قسنطينة;Annaba=عنابة
MA|Casablanca=الدار البيضاء;Rabat=الرباط;Fes|Fès=فاس;Marrakesh=مراكش;Tangier=طنجة;Agadir=أكادير
MR|Nouakchott=نواكشوط
SO|Mogadishu=مقديشو
DJ|Djibouti=جيبوتي
TR|Istanbul=إسطنبول;Ankara=أنقرة;Izmir|İzmir=إزمير;Bursa=بورصة;Gaziantep=غازي عنتاب;Konya=قونية;Antalya=أنطاليا;Trabzon=طرابزون
IR|Tehran=طهران
PK|Karachi=كراتشي;Lahore=لاهور;Islamabad=إسلام آباد
IN|Delhi=دلهي;Mumbai=مومباي;Hyderabad=حيدر آباد
BD|Dhaka=دكا
AF|Kabul=كابل
UZ|Tashkent=طشقند
ID|Jakarta=جاكرتا;Surabaya=سورابايا
MY|Kuala Lumpur=كوالالمبور
SG|Singapore=سنغافورة
NG|Kano=كانو;Lagos=لاغوس
SN|Dakar=داكار
KE|Nairobi=نيروبي
ET|Addis Ababa=أديس أبابا
ZA|Cape Town=كيب تاون;Johannesburg=جوهانسبرغ
GB|London=لندن;Birmingham=برمنغهام;Manchester=مانشستر;Glasgow=غلاسكو;Leeds=ليدز
IE|Dublin=دبلن;Cork=كورك;Galway=غالواي
FR|Paris=باريس;Marseille=مرسيليا;Lyon=ليون
DE|Berlin=برلين;Hamburg=هامبورغ;Munich=ميونخ;Frankfurt am Main=فرانكفورت;Köln|Koeln|Cologne=كولونيا;Stuttgart=شتوتغارت
NL|Amsterdam=أمستردام;Rotterdam=روتردام
BE|Brussels=بروكسل
SE|Stockholm=ستوكهولم;Malmö|Malmo=مالمو;Göteborg|Gothenburg=غوتنبرغ
NO|Oslo=أوسلو
DK|Copenhagen=كوبنهاغن
AT|Vienna=فيينا
CH|Zürich|Zurich|Zuerich=زيورخ;Genève|Geneva=جنيف
ES|Madrid=مدريد;Barcelona=برشلونة
IT|Rome=روما;Milan=ميلانو
GR|Athens=أثينا
RU|Moscow=موسكو
US|New York City=نيويورك;Los Angeles=لوس أنجلوس;Chicago=شيكاغو;Houston=هيوستن;Dallas=دالاس;Dearborn=ديربورن;Washington=واشنطن;Boston=بوسطن;San Francisco=سان فرانسيسكو;Miami=ميامي;Philadelphia=فيلادلفيا;Atlanta=أتلانتا;Detroit=ديترويت
CA|Toronto=تورونتو;Montréal|Montreal=مونتريال;Ottawa=أوتاوا;Vancouver=فانكوفر;Calgary=كالغاري
BR|São Paulo|Sao Paulo=ساو باولو
AU|Sydney=سيدني;Melbourne=ملبورن;Perth=بيرث;Brisbane=بريزبن
JP|Tokyo=طوكيو
KR|Seoul=سول
CN|Beijing=بكين;Shanghai=شنغهاي
"""
rows, alt = {}, {}
for l in open(sys.argv[1], encoding='utf8'):
    c = l.rstrip('\n').split('\t')
    for nm in {c[1], c[2]}:
        k = (c[8], nm)
        if k not in rows or int(c[14]) > int(rows[k][14]): rows[k] = c
    for nm in c[3].split(','):
        k = (c[8], nm)
        if k not in alt or int(c[14]) > int(alt[k][14]): alt[k] = c
gm = GeoMag()
out, missing = [], []
for line in RAW.strip().splitlines():
    cc, rest = line.split('|', 1)
    for it in rest.split(';'):
        names, ar = it.split('=')
        hit = next((rows[(k, n)] for k in ([cc, 'IL'] if cc == 'PS' else [cc]) for n in names.split('|') if (k, n) in rows), None) or next((alt[(k, ar)] for k in ([cc, 'IL'] if cc == 'PS' else [cc]) if (k, ar) in alt), None)
        if not hit: missing.append((cc, names)); continue
        la, ln = round(float(hit[4]), 3), round(float(hit[5]), 3)
        d = round(gm.calculate(glat=la, glon=ln, alt=0, time=2027.0).d, 1)
        tz = hit[17]
        if cc == 'PS' and tz == 'Asia/Jerusalem': tz = 'Asia/Hebron'
        out.append([ar, cc, la, ln, tz, d])
print(len(out), 'missing', missing)
for o in out:
    if o[0] in ('المفرق','عجلون','جنين','المدينة المنورة','أسيوط'): print(o)
with open('src/data/cities.ts', 'w', encoding='utf8') as f:
    f.write('// Generated by scripts/content/cities.py: coordinates and time zones from GeoNames (CC BY 4.0),\n// magnetic declination from the World Magnetic Model 2025.\n')
    f.write('/** [Arabic name, country, latitude, longitude, time zone, magnetic declination] */\nexport type CityRow = readonly [string, string, number, number, string, number]\n\nexport const CITIES: readonly CityRow[] = [\n')
    for o in out: f.write('  ' + json.dumps(o, ensure_ascii=False) + ',\n')
    f.write(']\n')
