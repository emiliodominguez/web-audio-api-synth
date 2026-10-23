# JS Synth

A polyphonic keyboard built with TypeScript, SCSS Modules, and the Web Audio API. Includes six sound presets, velocity-sensitive pointer input, computer keyboard shortcuts, optional MIDI, sustain and pitch controls, reverb, delay, and a live waveform display.

## Development

Use Node.js 22.12 or newer.

```sh
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000). Audio starts after the first playing gesture. Click **Connect MIDI** to request access to a hardware keyboard; MIDI requires a supported browser on localhost or HTTPS.

## Playing

- Play notes with **A W S E D F T G Y H U J K O L P ;**, or use the on-screen keys. Touch and pen input support multiple notes and sliding between keys.
- Hold **Space** for sustain, use **← / →** for pitch bend, and press **Escape** to stop all notes and clear effect tails.
- Use the octave buttons to move the computer keyboard range. On smaller screens, scroll the keybed or use its navigation buttons.
- Drag knobs vertically; hold **Shift** for precision and double-click to restore the preset value. Native range inputs also support keyboard adjustment.
- Patch edits and appearance are saved locally. Double-click the theme button to follow the system appearance again.

## Structure

```text
js/
  constants/   Control definitions, presets, note names, and required DOM elements
  shared/      DOM helpers, control feedback, storage, styling, and themes
  synth/       Audio graph, voice lifecycle, keyboard input, MIDI, presets, and screen
  main.ts      Instrument initialization
  types.ts     Shared control, preset, and voice types
scss/
  main.module.scss   SCSS Module entry point
  _*.scss            Global styles, instrument sections, variables, and responsive rules
tests/
  synth.spec.ts      Browser behavior tests against the production build
```

The HTML shell uses readable class names, which `js/shared/styles.ts` maps to scoped SCSS classes at startup. Dynamically created controls use the same module map. Element IDs remain stable for labels, accessibility relationships, and DOM lookups.

## Checks and production

```sh
npm run typecheck
npm run format:check
npx playwright install chromium
npm test
npm run build
npm run preview
```

The browser tests cover audio output from every preset, note ownership, sustain, cancellation, saved patches, MIDI messages, and mobile controls. MIDI tests emulate a device; a physical keyboard can be connected for a hardware check.

Deploy the generated `dist/` directory to a static host. Asset URLs are relative, so the build can also be served from a subdirectory such as GitHub Pages.
