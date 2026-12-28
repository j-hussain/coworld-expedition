// A slow network can take more than the 100 ms available at a paced
// decision. Reserve a precise later decision, before the deadline. Never
// replay the last command, change a reserved destination or extend the clock.
export class Link {
  constructor() {
    this.lead = 0
    this.history = []
    this.quiet = 0
    this.misses = 0
    this.last = -1
    this.booked = new Map()
    this.sent = new Map()
    this.best = Infinity
  }
  measure(echo, send) {
    this.sent.set(echo, performance.now())
    send({ echo })
  }
  echo(id) {
    const issued = this.sent.get(id)
    if (issued == null || this.stage) return
    this.sent.delete(id)
    this.best = Math.min(this.best, performance.now() - issued)
    this.lead = this.best < 79 ? 0 : this.best < 178 ? 1 : 2
  }
  sample(ms, failed) {
    this.misses = failed ? this.misses + 1 : 0
    if (Number.isFinite(ms)) {
      this.history.push(ms)
      if (this.history.length > 25) this.history.shift()
      const sorted = this.history.slice().sort((a, b) => a - b)
      this.typical = sorted[Math.floor(sorted.length * 0.5)]
      // Guard against single-frame GC or shader compilation stalls.
      const high = sorted[Math.floor((sorted.length - 1) * 0.9)]
      const needed = high < 83 ? 0 : high < 182 ? 1 : 2
      if (this.history.length >= 3 && needed > this.lead) this.lead = needed
      // A lower delay has to persist. Skipping a dispatch will let
      // outstanding commands finish in order while the delay decreases.
      this.quiet = this.lead && ms < 100 * this.lead - 32 ? this.quiet + 1 : 0
      if (this.quiet >= 36) {
        this.lead--
        this.quiet = 0
      }
    }
    if (this.misses > 5) this.lead = 2
  }
  respond(packet, decide, send) {
    const { world: w, link_ms, last } = packet
    this.sample(link_ms, last === 'timeout')
    if (this.stage !== w.stage) {
      this.stage = w.stage
      this.booked.clear()
      this.last = -1
      this.misses = 0
    }
    const now = w.tick,
      due = now + this.lead * 3
    for (const at of this.booked.keys()) if (at < now) this.booked.delete(at)
    if (due > this.last) {
      let pending = false
      for (const a of this.booked.values())
        if (a.op) {
          pending = true
          break
        }
      const action = decide(w, due - now, pending)
      send(this.lead ? { tick: now, action, lead: this.lead } : { tick: now, action })
      this.booked.set(due, action)
      this.last = due
    }
    this.waiting = null
    for (const [at, a] of this.booked) if (at > now && a.op) this.waiting = a.op
    return this.booked.get(now) ?? {}
  }
}
