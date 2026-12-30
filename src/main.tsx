import '@fontsource/ibm-plex-sans-arabic/arabic-400.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css'
import '@fontsource/ibm-plex-sans-arabic/latin-400.css'
import '@fontsource/ibm-plex-sans-arabic/latin-600.css'
import '@fontsource/noto-naskh-arabic/arabic-500.css'
import './index.css'
import './lib/install'
import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { loadLanguage } from './lib/i18n'
import { dropOldStorage, settings, startLight } from './lib/state'
import { keepUpToDate } from './lib/update'
import { lookOf } from './ui/mode'

dropOldStorage()
startLight()
keepUpToDate()
document.documentElement.dataset.mode = lookOf(settings.get(), new Date())

// The names of the surahs are drawn by their font from codes. Until it is here the codes stay out of sight.
const showNames = () => {
  if ([...document.fonts].some((f) => f.family.replace(/["']/g, '') === 'Surah' && f.status === 'loaded')) document.documentElement.dataset.names = ''
}
document.fonts.addEventListener('loadingdone', showNames)
document.fonts.load("40px 'Surah'", '001surah').then(showNames, () => {})

// The screens are read after the language is known, so their fixed labels are already in it.
await loadLanguage(settings.get().lang).catch((e: unknown) => console.warn('language:', e))
const [{ default: App }, { Boundary }] = await Promise.all([import('./App'), import('./ui/Boundary')])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Boundary>
      <MotionConfig reducedMotion="user">
        {/* A tap opens its screen before anything else, also while a recitation keeps the page busy. */}
        <BrowserRouter useTransitions={false}>
          <App />
        </BrowserRouter>
      </MotionConfig>
    </Boundary>
  </StrictMode>,
)
