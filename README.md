<div align="center">

# هداية · Hidaya

### The Quran, adhkar and prayer times under a living sky, and an ayah a day between friends.

<img src="./docs/screenshot.png" width="320" alt="The Today screen of Hidaya">

</div>

---

## What it does

- **A mosque under your own sky.** A 3D courtyard, built in code and lit live from the true height of the sun, or the true phase of the moon, over your city. Drag the sun along its path to see the rest of the day.
- **The Madinah mushaf**, page by page and line by line as printed, with tajweed colours, search, tafsir and fifteen reciters.
- **Touch an ayah, touch a friend, and it is sent.** When both of you send something in a day, your lantern stays lit and the streak grows.
- **Adhkar and duas with their sources.** Every item carries its takhrij and grade.
- **Prayer times** computed on the device, checked in tests against Aladhan, with a calendar export for alerts while the app is closed.
- **Qibla, tasbih, hijri calendar, khatma plan** and hadith from the two Sahihs with their explanations.
- **Four looks**: automatic with the sun, light, night, and eye comfort with adjustable warmth and dimming.
- **Arabic and English**, with the published translations of the Quran and hadith.
- Installable, works offline, no ads and no tracking.

## Content is never typed by hand

`npm run content` rebuilds the text from its sources and refuses to write anything if one check fails:

- The Quran text is compared ayah by ayah between Quran Foundation, QuranEnc.com and Tanzil.
- Each dhikr must match its source, and its hadith on HadeethEnc.com where there is one.
- Hadith come from HadeethEnc.com as published, limited to those in al-Bukhari or Muslim.

Friends exchange references, not text, so a message can never carry an altered ayah or an invented hadith.

## Run it

```bash
npm install
npm run dev            # everything but the friends
npm run dev:friends    # the friends too, on the Firestore emulator (needs Java 25)
npm run check    # types, lint and tests
npm run build
```

## Deploy

The site is a static build plus one function in `api/`. The friends need a Firebase project with Firestore and Google sign-in, and these variables:

| Variable | Purpose |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT` | The service account key, as JSON |
| `FIREBASE_API_KEY` | The web API key of the project |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | The web client that Firebase made for Google sign-in |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web push, from `npx web-push generate-vapid-keys` |
| `CRON_SECRET` | Protects the evening reminder |

`firebase deploy` puts the rules and indexes in place. The rules refuse everyone: only the function reads and writes, and the page never loads Firebase. `server/store.ts` describes what is kept.

## Sources

Mushaf pages and fonts: King Fahd Complex, through Quran Foundation. Tafsir: Al-Muyassar, QuranEnc.com v1.0.1. English Quran: Rowwad Translation Center, QuranEnc.com v1.0.22. Hadith, Arabic and English: HadeethEnc.com. Recitations: EveryAyah.com. Cities: GeoNames, CC BY 4.0.
