import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Star } from 'lucide-react'
import AppShell from './components/AppShell'
import Placeholder from './components/Placeholder'
import Home from './pages/Home'
import Adhkar from './pages/Adhkar'
import Tasbih from './pages/Tasbih'
import Library from './pages/Library'
import Quran from './pages/Quran'
import Surah from './pages/Surah'
import Prayer from './pages/Prayer'
import Qibla from './pages/Qibla'
import Calendar from './pages/Calendar'
import More from './pages/More'
import Mushaf from './pages/Mushaf'
import MushafReader from './pages/MushafReader'
import Reminders from './pages/Reminders'
import About from './pages/About'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<Home />} />
          <Route path="/adhkar/:setId" element={<Adhkar />} />
          <Route path="/tasbih" element={<Tasbih />} />
          <Route path="/library" element={<Library />} />
          <Route path="/quran" element={<Quran />} />
          <Route path="/quran/:surahNumber" element={<Surah />} />
          <Route path="/mushaf" element={<MushafReader />} />
          <Route path="/mushaf/page/:page" element={<MushafReader />} />
          <Route path="/mushaf-pdf" element={<Mushaf />} />
          <Route path="/prayer" element={<Prayer />} />
          <Route path="/qibla" element={<Qibla />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/more" element={<More />} />
          <Route path="/reminders" element={<Reminders />} />
          <Route path="/about" element={<About />} />
          <Route
            path="/favorites"
            element={
              <Placeholder
                title="المفضلة"
                note="هنا ستجد أذكارك وآياتك المحفوظة. الميزة قادمة في مرحلة لاحقة."
                icon={<Star size={34} />}
              />
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
