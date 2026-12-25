
{
  const seen: string[] = []
  let zero = 0
  const box = document.createElement('p')
  box.style.cssText = 'position:fixed;top:0;left:0;z-index:99;font-size:6px;pointer-events:none;width:100%'
  document.body.append(box)
  for (const k of ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'touchcancel'])
    addEventListener(k, (e) => {
      if (e.timeStamp - zero > 1500) { zero = e.timeStamp; seen.length = 0 }
      seen.push(k.replace('pointer', 'P').replace('touch', 'T') + Math.round(e.timeStamp - zero))
      box.textContent = 'LOG ' + seen.join(' ')
    }, true)
}
