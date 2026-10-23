# JS Synth | Play a synthesizer in your browser

Play piano, electric keys, lead, organ, pad, and analog synth sounds with your computer keyboard, a MIDI controller, or touch. Audio is generated in your browser with the Web Audio API.

**[Play JS Synth](https://emiliodominguez.github.io/web-audio-api-synth/)** · [Run locally](#run-locally)

[![Build and browser tests](https://github.com/emiliodominguez/web-audio-api-synth/actions/workflows/pages.yml/badge.svg)](https://github.com/emiliodominguez/web-audio-api-synth/actions/workflows/pages.yml)

![JS Synth with six sound presets, sound controls, pitch and modulation wheels, and a piano keyboard](public/social-preview.png)

![Plays the pianito Fabián](assets/pianito.gif)

## What you can play

| Sound         | Preset       |
| ------------- | ------------ |
| Piano         | Studio piano |
| Electric keys | Tine keys    |
| Lead          | Cumbia lead  |
| Organ         | Reed organ   |
| Pad           | Velvet pad   |
| Analog synth  | Init synth   |

- 49 on-screen keys from C3 to C7, with up to 24 voices.
- Velocity-sensitive touch and pen input, multi-touch chords, and glissando.
- MIDI notes, sustain pedal, pitch bend, and modulation.
- Oscillator waveforms, filter, envelope, vibrato, reverb, and feedback delay.
- Live waveform and output meter, light and dark themes, and locally saved patches.

## Run locally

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

The GitHub Actions workflow checks formatting, builds the app, and runs the browser tests on pushes and pull requests. Successful pushes to `main` copy the compiled files from `dist/` to `gh-pages` and request a Pages build. GitHub Pages publishes that branch, so it serves JavaScript and CSS rather than TypeScript source.

To run the same browser tests against the published demo:

```sh
SYNTH_BASE_URL=https://emiliodominguez.github.io/web-audio-api-synth/ npm test
```
