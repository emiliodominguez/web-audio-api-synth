import { releasePerformance } from "./keys";
import { state } from "./state";
import { presets } from "../constants/presets";
import { defaultValues } from "../constants/controls";
import { renderControls } from "./controls";
import { saveSettings } from "../shared/settings";
import { getElement } from "../shared/dom";

/**
 * Loads a sound's settings while preserving the master level.
 * @param index The preset position.
 */
function selectPreset(index: number): void {
	releasePerformance();

	const volume = state.values.volume;
	const preset = presets[index];

	state.selectedPreset = index;
	state.currentEngine = preset.engine;
	state.mainOscillator.type = preset.wave;
	state.biQuadFilter.type = "lowpass";
	Object.assign(state.values, defaultValues, preset.values, { volume });
	state.modified = false;
	renderControls();
	saveSettings();
}

/** Builds the quick-access sound bank. */
export function setPresets(): void {
	const bank = getElement("#preset-bank");

	for (const [index, preset] of presets.entries()) {
		const button = document.createElement("button");
		const number = document.createElement("span");
		const name = document.createElement("strong");

		button.type = "button";
		button.dataset.preset = String(index);
		number.textContent = String(index + 1).padStart(2, "0");
		name.textContent = preset.name;
		button.append(number, name);
		button.addEventListener("click", function loadPreset() {
			selectPreset(index);
		});
		bank.append(button);
	}
}
