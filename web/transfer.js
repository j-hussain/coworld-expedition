// Re-check the clicked offer against the next public observation. Do not
// reinterpret a swap as a gift or a changed socket as the old module.
import { distance } from './camera.js'
export function proximity(p, q) {
  if (!p || !q || p === q) return 'Unavailable'
  if (!p.hp || !q.hp) return 'Disabled'
  if (p.travel || q.travel) return 'In transit'
  if (Math.abs(p.height - q.height) > 3.98) return 'Other level'
  if (distance(p.pos, q.pos) > 8.96) return 'Out of range'
  return null
}
export function kitReason(p, q) {
  return (
    proximity(p, q) ||
    (!p.kits ? 'No kits' : q.kits >= 4 ? 'Full' : p.gift_cd || p.busy || p.stagger ? 'Busy' : null)
  )
}
export function transfer(w, from, to, index) {
  const p = w.team[from],
    q = w.team[to]
  const item = p?.gear[index]
  const trade = p?.trade?.from === to ? p.trade : null
  const mode = trade ? 'Swap' : q?.gear.length === 3 ? 'Offer' : 'Give'
  const blocked =
    proximity(p, q) ||
    (item == null
      ? 'Empty'
      : p.gift_cd
        ? 'Busy'
        : q.gear.includes(item)
          ? 'Installed'
          : mode === 'Offer' && q.trade && q.trade.from !== from
            ? 'Pending'
            : null)
  const quote = [from, to, index, item, mode, trade?.item, trade?.slot, trade?.until].join('/')
  return { from, to, item, index, mode, trade, blocked, quote }
}
export function matchTransfer(w, last) {
  const fresh = transfer(w, last.from, last.to, last.index)
  if (!fresh.blocked && last.quote === fresh.quote) return { give: fresh.index, ally: fresh.to }
  return null
}
