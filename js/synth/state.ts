import type { Engine, RangeControl, RangeId, SynthVoice } from "../types";
import { defaultValues } from "../constants/controls";

/** Patch settings and input ownership shared by the synth modules. */
export const state = {
	values: Object.seal({ ...defaultValues }),
	mainOscillator: Object.seal({ type: "triangle" as OscillatorType }),
	biQuadFilter: Object.seal({ type: "lowpass" as BiquadFilterType }),
	pressedNote: {} as Record<string, OscillatorNode>,
	heldNotes: new Map<string, number>(),
	liveVoices: new Set<SynthVoice>(),
	voiceLookup: new WeakMap<OscillatorNode, SynthVoice>(),
	pointers: new Map<number, number | null>(),
	pedals: new Set<string>(),
	bendKeys: new Set<string>(),
	controlDefinitions: new Map<RangeId, RangeControl>(),
	controlDrags: new Map<number, { input: HTMLInputElement; lastY: number; fraction: number }>(),
	selectedPreset: 0,
	currentEngine: "piano" as Engine,
	keyboardOctave: 4,
	pitch: 0,
	modulation: 0,
	sustain: false,
	modified: false,
};
