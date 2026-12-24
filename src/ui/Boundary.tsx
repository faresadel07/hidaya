import { t } from '../lib/i18n'
import { Component, type ReactNode } from 'react'

/** The last net: a broken screen offers a way out instead of going blank. */
export class Boundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  override componentDidCatch(error: unknown) {
    console.error(error)
  }
  override render() {
    if (!this.state.broken) return this.props.children
    return (
      <div className="empty" style={{ position: 'absolute', inset: 0, alignContent: 'center' }}>
        <p>{t('حدث خلل غير متوقع. بياناتك محفوظة على جهازك.')}</p>
        <button className="btn" onClick={() => location.assign('/')}>{t('العودة إلى البداية')}</button>
      </div>
    )
  }
}
