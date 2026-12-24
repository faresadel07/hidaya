import { useLocation, useNavigate } from 'react-router-dom'

export const TAB_PATHS: readonly string[] = ['/', '/mushaf', '/adhkar', '/friends']

/** Goes back when there is somewhere to go, otherwise to the parent screen. */
export function useBack(parent: string) {
  const navigate = useNavigate()
  const { key } = useLocation()
  return () => (key === 'default' ? navigate(parent, { replace: true }) : navigate(-1))
}
