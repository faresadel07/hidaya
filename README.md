<div align="center">

# Hidaya

### A daily companion for the Muslim: Quran, adhkar, prayer and qibla in one calm, beautiful app.

<img src="./docs/screenshot.png" width="320" alt="screenshot">

</div>

---

## Features

- **Quran** with the full Uthmani text, colored tajweed and verse by verse recitation audio from classic reciters
- **Mushaf reader** that turns page by page like a printed copy
- **Morning and evening adhkar** with counters that reset daily and progress tracking
- **Digital tasbih** with several dhikr, targets of 33, 99, 100 and 1000, haptic feedback, a progress ring and a daily total
- **Prayer times** for the user's location, with automatic city detection and a safe fallback
- **Qibla compass** using the device orientation sensors
- **Hijri calendar**
- **Reminders** for adhkar and prayers
- **Share as image:** turn any verse or dhikr into a designed card ready for social media
- **Themes:** three background themes with tuned overlays for readability
- Installable PWA that works offline, full right to left Arabic interface

## Engineering

| Layer | Choice |
| --- | --- |
| UI | React 19, TypeScript, Tailwind CSS v4, React Router |
| Platform | Vite, vite-plugin-pwa |
| Quran text and tajweed | Quran.com API |
| Recitation audio | EveryAyah |
| Prayer times, qibla, Hijri dates | Aladhan API |
| Location | Browser geolocation with OpenStreetMap reverse geocoding |

Everything is stored on the device. There is no account and no tracking.

## Run locally

```bash
npm install
npm run dev
```

Scanned mushaf page images are not included in this repository for licensing
reasons; the page reader expects them under `public/mushaf-pages/`.
