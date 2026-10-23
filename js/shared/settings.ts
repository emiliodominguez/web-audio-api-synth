import { state } from "../synth/state";
import { clamp } from "./math";
import { presets } from "../constants/presets";
import type { Engine } from "../types";

let saveTimer: number | undefined;

/** Saves edits without making playback depend on local storage. */
export function saveSettings(): void {
	clearTimeout(saveTimer);
	saveTimer = window.setTimeout(function persistSettings() {
		try {
			localStorage.setItem(
				"js-synth-patch-v2",
				JSON.stringify({
					values: state.values,
					selectedPreset: state.selectedPreset,
					currentEngine: state.currentEngine,
					wave: state.mainOscillator.type,
					filter: state.biQuadFilter.type,
					keyboardOctave: state.keyboardOctave,
					modified: state.modified,
				}),
			);
		} catch {
			/* Playback remains available when storage is disabled. */
		}
	}, 180);
}

/** Validates locally saved settings before restoring the patch. */
export function restoreSettings(): void {
	try {
		const saved: unknown = JSON.parse(localStorage.getItem("js-synth-patch-v2") || "null");

		if (!saved || typeof saved !== "object") return;

		const patch = saved as Record<string, unknown>;
		const storedValues = patch.values && typeof patch.values === "object" ? (patch.values as Record<string, unknown>) : {};

		for (const [id, control] of state.controlDefinitions)
			if (typeof storedValues[id] === "number") state.values[id] = clamp(storedValues[id], control.min, control.max);

		state.selectedPreset = typeof patch.selectedPreset === "number" ? Math.round(clamp(patch.selectedPreset, 0, presets.length - 1)) : 0;
		state.currentEngine = presets.some(function knownEngine(preset) {
			return preset.engine === patch.currentEngine;
		})
			? (patch.currentEngine as Engine)
			: presets[state.selectedPreset].engine;
		state.mainOscillator.type = ["sine", "square", "triangle", "sawtooth"].includes(String(patch.wave))
			? (patch.wave as OscillatorType)
			: presets[state.selectedPreset].wave;
		state.biQuadFilter.type = ["lowpass", "highpass", "bandpass", "lowshelf", "highshelf", "peaking", "notch"].includes(String(patch.filter))
			? (patch.filter as BiquadFilterType)
			: "lowpass";
		state.keyboardOctave = typeof patch.keyboardOctave === "number" ? Math.round(clamp(patch.keyboardOctave, 3, 5)) : 4;
		state.modified = patch.modified === true;
	} catch {
		/* A damaged or unavailable save falls back to the piano. */
	}
}
