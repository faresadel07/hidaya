
if (matchMedia('(display-mode: standalone)').matches) {
  const root = document.documentElement
  let left = 12
  const nudge = () => {
    if (window.innerHeight >= screen.height - 4 || left-- <= 0) return
    root.style.height = 'calc(100lvh + 1px)'
    window.scrollTo(0, 1)
    requestAnimationFrame(() => { window.scrollTo(0, 0); root.style.height = ''; setTimeout(nudge, 250) })
  }
  requestAnimationFrame(nudge)
}
