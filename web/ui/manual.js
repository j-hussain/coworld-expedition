import { n, icon, sigil, bindings, keycap, affinities, classMark, scrub } from './marks.js'
import { specification, weakness, sec, maxIntegrity } from '../loadout.js'
const metres = (x) => x + ' m'
const story = (glyph, heading, description) =>
  `<article>${icon(glyph)}<div><h3>${heading}</h3><p>${description}</p></div></article>`
const plan = (s) => {
  const core = weakness(s.boss)
  const name = scrub(n.enemies[32 + s.boss]),
    weak = `<b style="color:${affinities[core]}">${scrub(n.gear[core])}</b>`
  return `<div class="briefing">
  ${story('day', 'Two days to prepare', 'Explore together or split up. Patrols build shared experience. Work camps offer a core to the closest pilot who needs it. Use ' + keycap('M') + ' to locate camps offering ' + weak + '.')}
  ${story('signal', 'Choose a route', 'Click the map to signal a destination. Press ' + keycap('N') + ' to track a partner’s calls. Press ' + keycap('K') + ' to face the marker below the radar. You control movement.')}
  ${story('storm', 'Beat the storm', 'Head inside the gold ring before the storm closes. Intercept incoming cargo near the night site for supplies. Each escaped transport gives the night machine nine seconds of shielding.')}
  ${story('night', 'Survive both nights', 'Defeat each machine before the timer runs out. Disabled teammates need a kit and a rescue. If all three shut down, the expedition ends.')}
  ${story('boss' + s.boss, name, 'Use the final preparation time to pass equipment and spare kits. ' + scrub(n.bossNotes[s.boss]))}
 </div>`
}
const tactics = () => `<div class="briefing">
 ${story('lock', 'Commit to a target', 'Click or hold J to strike the nearest threat. Lock with Tab, or hold V to aim where your cursor meets the ground. An amber reticle means the point is beyond primary range.')}
 ${story('dodge', 'Watch for impact', 'The notch on your energy bar marks one dodge. Jump low waves and leave pools with outward arrows. Share a blue ring to split damage and expose the source. Dodge if you’re alone.')}
 ${story('wave', 'Break stability', 'Teal tracks integrity, amber tracks energy and blue tracks stability. Break an enemy’s blue bar to interrupt its attack and create an opening. From the second night, jump the wave as a boss restarts.')}
 ${story('arc', 'Combine two charges', 'A white diamond marks a fresh charge from an ally. Follow their hit with a damaging E or Q of another affinity within 1.2 s to strip an extra 16 stability. Each fresh charge can couple once.')}
 ${story('field', 'Open a firing angle', 'On the armour dial you’re at the bottom. Circle towards gaps in the amber plates or break the escort’s stability. Exposing or staggering the heavy withdraws its armour.')}
 ${story('field', 'Cut the supply grid', 'Pink lines on the map connect a heavy machine to two camps. Each line blocks 16% damage until stagger. Powered camps target the farthest pilot in range. Clear either end to cut a line.')}
 ${story('camp', 'Stay within 62 m', 'Camps and heavy machines issue one core each. Heavy machines offer one tool to the nearest eligible pilot first. Stand within 32 m of a heavy to claim a kit if you have the fewest.')}
 ${story('repair', 'Restart a teammate', 'Use F within 4.8 m to spend a kit. Each night and the last fight allow two rescues per pilot and no automatic reboot. In daylight, disabled pilots can steer slowly toward help with WASD. A kit always works in daylight.')}
  ${story('repair', 'Gather within 18 m', 'Use a station to restore up to 135 integrity and two kits to each nearby active pilot on the same level. Stations and caches each work once. A violet cache offers one sealed relay to the closest eligible pilot.')}
 ${story('station', 'Bring back a pilot', 'Two automatic reboots each day take 22 s each and cost a kit and the last module if available. Use 4, 5 or 6 for seat 1, 2 or 3. Away from a station, this marks the nearest one before the storm. At a station, a 2.4 s recall spends it and saves the pilot’s gear.')}
 </div>`

const list = (items) =>
  `<div class="controls">${items.map(([k, txt]) => `<span>${keycap(k)}<span>${txt}</span></span>`).join('')}</div>`
function controls(s) {
  if (s.watching)
    return `<p>Follow a seat by number. Drag to orbit and scroll to zoom. The overhead view frames nearby partners. Move the pointer or tap to reveal playback controls. In cinematic view, click the scene or press U to return.</p>${list(
      [
        ['1 2 3', 'Change seat'],
        ['V', 'Cycle camera'],
        ['M', 'Field map'],
        ['I', 'Equipment'],
        ['U', 'Cinematic view'],
        ['Esc', 'Settings / return'],
      ].concat(
        s.kind === 'replay'
          ? [
              ['N', 'Inspect decisions'],
              ['Space', 'Pause / resume'],
              ['← →', 'Seek 5 s'],
              ['Shift ← →', 'Seek 30 s'],
              ['[ ]', 'Change speed'],
              [', .', 'Step 0.1 s'],
            ]
          : []
      )
    )}`
  return list([
    ['WASD', 'Move'],
    ['Shift', 'Sprint'],
    ['RMB', 'Drag to orbit'],
    ['Wheel', 'Zoom'],
    ['P', 'Mouse look on / off'],
    ['RMB locked', 'Secondary'],
    ['Arrows', 'Turn camera'],
    ['K', 'Face marker'],
    ['LMB / J', 'Primary attack'],
    ['E', 'Secondary'],
    ['Q', 'Class ability'],
    ['R', 'Signature'],
    ['Tab / MMB', 'Lock / cycle target'],
    ['Hold V', 'Aim at cursor'],
    ['L', 'Release lock'],
    ['Space', 'Evade'],
    ['X', 'Jump low waves'],
    ['C', 'Use a repair kit'],
    ['F', 'Use site / revive'],
    ['M', 'Map & route'],
    ['N', 'Track / stop tracking'],
    ['I', 'Give equipment or a kit'],
    ['1 2 3', 'Take A / B / pass'],
    ['[ ]', 'Change socket'],
    ['Shift 1–3', 'Link repair / track'],
    ['1–3 down', 'Watch teammate'],
    ['G', 'Regroup here'],
    ['T', 'Signal danger'],
    ['4 5 6', 'Station recall by seat'],
    ['Z', 'Request help'],
    ['B', 'Signal burst'],
    ['Y', 'Offer supplies'],
    ['U', 'Toggle overlay'],
    ['H', 'Field manual'],
    ['O', 'Display & sound'],
  ])
}
function kit(s) {
  const pilot = s.w?.team[s.slot]
  const role = s.manualRole ?? pilot?.class ?? s.classId
  const live = role === pilot?.class
  const p = live ? pilot : { class: role, gear: [] }
  const base = maxIntegrity(role)
  const selected = live ? 'Installed modules' : 'Standard kit'
  return `<div class="manual-classes">
   ${n.classes.map((name, i) => `<button title="${scrub(name)}" aria-label="${scrub(name)}" data-cmd="manual-role" data-val="${i}" aria-pressed="${i === role}">${icon(classMark(i))}<span>${scrub(name)}</span></button>`).join('')}
 </div>
 <div class="manual-heading">
   <h3>${scrub(n.classes[role])}</h3>
   <span class="cap">${selected} · ${live ? p.max_hp : base} integrity</span>
 </div>
 <p>${scrub(n.descriptions[role])}${role === 5 ? ' E picks the lowest integrity fraction in range. Shift 1–3 pins a receiver. Press the same keys again for automatic selection.' : ''}</p>
 <div class="manual-kit">
 ${n.abilities[role]
   .map((name, i) => {
     const a = specification(s, p, i)
     const tone =
       a.tone != null ? `<b style="color:${affinities[a.tone]}">${scrub(n.affinities[a.tone])}</b> · ` : ''
     const phases = [a.wind, a.active, a.recovery]
     const legend = phases
       .map((time, k) => `<span>${['Windup', 'Active', 'Recovery'][k]} ${sec(time)}</span>`)
       .join('')
     return `<div>${icon(sigil(role, i))}<div class="ability">
     <div><strong>${scrub(name)}</strong> ${keycap(bindings[i])}<small>${tone}${a.cost} energy · ${metres(a.reach)}</small></div>
     <p>${scrub(n.abilityNotes[role][i])}</p>
     <div class="duration">${legend}</div>
     <div class="timing" role="img" aria-label="Total commitment ${sec(a.total)}">${phases.map((time) => `<i style="flex:${time}"></i>`).join('')}</div>
   </div><div class="total"><span>${sec(a.total)}</span>Committed<span>${a.cd ? sec(a.cd) : '—'}</span>Cooldown</div></div>`
   })
   .join('')}
 </div>
 <p class="hint">Cooldown starts on input. Recovery must finish before another action. A dodge costs ${specification(s, p, 4).cost} energy. An amber underline means an attack will leave too little energy to dodge.</p>`
}
const sections = {
  plan: ['Expedition', plan],
  kit: ['Class kit', kit],
  tactics: ['Tactics', tactics],
  controls: ['Controls', controls],
}
export function guide(s) {
  const tab = s.manualTab ?? (s.watching ? 'controls' : 'plan')
  return `<div class="cap">Field manual · ${s.profileName}</div>
 <nav class="manual-nav">${Object.entries(sections)
   .map(
     ([id, [title]]) =>
       `<button data-cmd="manual" data-val="${id}" aria-pressed="${id === tab}">${title}</button>`
   )
   .join('')}</nav>
 ${sections[tab][1](s)}
 <div class="footer"><span class="hint">${s.canPilot ? 'H · Field manual' : s.rec ? 'Playback paused' : 'H · Field manual'}</span><button class="secondary" data-cmd="close">Return ${keycap('Esc')}</button></div>`
}
