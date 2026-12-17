import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { usePersistentState } from './storage'

export interface Theme {
  id: string
  name: string
  url: string
  /** uniform cream-veil opacity over the image, tuned per image brightness */
  veil: number
}

export const THEMES: Theme[] = [
  { id: 'pearl', name: 'اللؤلؤي', url: '/images/themes/pearl.jpg', veil: 0.4 },
  { id: 'gold', name: 'الذهبي', url: '/images/themes/gold.jpg', veil: 0.46 },
  { id: 'azure', name: 'الفيروزي', url: '/images/themes/azure.jpg', veil: 0.54 },
]

export const DEFAULT_THEME = 'pearl'

interface ThemeCtx {
  theme: Theme
  themeId: string
  setTheme: (id: string) => void
  themes: Theme[]
  dark: boolean
  toggleDark: () => void
}

const Ctx = createContext<ThemeCtx | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setTheme] = usePersistentState('theme', DEFAULT_THEME)
  const [dark, setDark] = usePersistentState('dark', false)
  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0]

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  const toggleDark = () => setDark((d) => !d)

  return (
    <Ctx.Provider value={{ theme, themeId, setTheme, themes: THEMES, dark, toggleDark }}>
      {children}
    </Ctx.Provider>
  )
}

export function useTheme(): ThemeCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
