import { styles } from "./styles";
import { state } from "../synth/state";
import { getElement } from "./dom";
import type { RangeControl, RangeId } from "../types";

/**
 * Converts a control value to a physical dial position.
 * @param control The range definition.
 * @param value The current value.
 * @returns A position between zero and one.
 */
export function controlFraction(control: RangeControl, value: number): number {
	return control.logarithmic
		? Math.log(value / control.min) / Math.log(control.max / control.min)
		: (value - control.min) / (control.max - control.min);
}

/**
 * Updates a dial, fader and its value readout.
 * @param input The native range input.
 */
export function updateControl(input: HTMLInputElement): void {
	const control = state.controlDefinitions.get(input.id as RangeId);
	const value = Number(input.value);
	const fraction = control ? controlFraction(control, value) : (value - Number(input.min)) / (Number(input.max) - Number(input.min));
	const parent = input.closest<HTMLElement>(`.${styles["control"]}, .${styles["wheel-control"]}`)!;

	parent.style.setProperty("--rotation", `${-135 + fraction * 270}deg`);
	parent.style.setProperty("--arc", `${fraction * 270}deg`);
	parent.style.setProperty("--fill", `${fraction * 100}%`);
	parent.style.setProperty("--wheel-offset", `${(0.5 - fraction) * 36}px`);

	if (!control) return;

	let label =
		control.unit === "s"
			? value < 1
				? `${Math.round(value * 1000)} ms`
				: `${value.toFixed(2)} s`
			: `${Number(value.toFixed(1))}${control.unit ? ` ${control.unit}` : ""}`;

	if (control.unit === "Hz" && value >= 1000) label = `${(value / 1000).toFixed(1)} kHz`;
	if (!control.unit && control.max <= 1) label = `${Math.round(value * 100)}%`;

	getElement<HTMLOutputElement>(`#${input.id}-value`).value = label;
	input.setAttribute("aria-valuetext", label);
}
