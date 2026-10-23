import { styles } from "../shared/styles";
import type { RangeControl, RadioControl, RangeId } from "../types";
import { state } from "./state";
import { controlsGroups, defaultValues } from "../constants/controls";
import { getElement } from "../shared/dom";
import { keyboardControls } from "../constants/html-elements";
import { clamp } from "../shared/math";
import { presets } from "../constants/presets";
import { setPitch, applyAudioSettings } from "./audio";
import { updatePatchStatus } from "./screen";
import { saveSettings } from "../shared/settings";
import { updateControl, controlFraction } from "../shared/control-display";

/**
 * Sets the control based on its type.
 * @param control The control definition.
 * @returns The control element or radio options.
 */
function setControl(control: RangeControl | RadioControl): HTMLDivElement | HTMLDivElement[] {
	if (control.type === "radio") {
		return control.options.map(function setOption(option) {
			const optionDiv = document.createElement("div");
			const optionLabel = document.createElement("label");
			const optionInput = document.createElement("input");
			const symbol = document.createElement("span");

			optionDiv.className = `${styles["control"]} ${styles[control.class]}`;
			optionLabel.htmlFor = option.value;
			optionLabel.append(option.label);
			symbol.textContent = option.symbol || "";
			symbol.setAttribute("aria-hidden", "true");
			optionLabel.prepend(symbol);
			optionInput.type = "radio";
			optionInput.id = option.value;
			optionInput.name = control.id;
			optionInput.value = option.value;
			optionDiv.append(optionLabel, optionInput);

			return optionDiv;
		});
	}

	const controlDiv = document.createElement("div");
	const controlLabel = document.createElement("label");

	controlDiv.className = `${styles["control"]} ${styles[control.class]}`;
	controlLabel.htmlFor = control.id;
	controlLabel.textContent = control.label;
	controlDiv.append(controlLabel);

	if (control.type === "select") {
		const select = document.createElement("select");

		select.id = control.id;

		for (const option of control.options) select.add(new Option(option.label, option.value));

		controlDiv.append(select);

		return controlDiv;
	}

	if (control.type !== "knob" && control.type !== "range") return controlDiv;

	const controlInput = document.createElement("input");
	const output = document.createElement("output");

	state.controlDefinitions.set(control.id, control);
	controlInput.type = "range";
	controlInput.id = control.id;
	controlInput.min = String(control.min);
	controlInput.max = String(control.max);
	controlInput.step = String(control.step);
	output.htmlFor = control.id;
	output.id = `${control.id}-value`;

	if (control.type === "knob") {
		const housing = document.createElement("div");
		const cap = document.createElement("span");

		housing.className = styles["knob-housing"];
		cap.className = styles["knob-cap"];
		cap.setAttribute("aria-hidden", "true");
		housing.append(cap, controlInput);
		controlDiv.append(housing, output);
	} else {
		controlDiv.append(controlInput, output);
	}

	return controlDiv;
}

/** Sets the controls HTML elements from their configuration. */
function setControlsElements(): void {
	for (const { name, id, controls } of controlsGroups) {
		const controlGroupDiv = document.createElement("fieldset");
		const legend = document.createElement("legend");

		controlGroupDiv.className = `${styles["controls-group"]} ${styles[id]}`;
		legend.textContent = name;
		controlGroupDiv.append(legend);

		for (const control of controls) {
			const elements = setControl(control);

			controlGroupDiv.append(...(Array.isArray(elements) ? elements : [elements]));
		}

		if (id === "master") getElement("#master-control").append(controlGroupDiv);
		else keyboardControls.append(document.createComment(name), controlGroupDiv);
	}
}

/** Sets up relative knob dragging while preserving native keyboard controls. */
function setKnobs(): void {
	for (const input of document.querySelectorAll<HTMLInputElement>(`.${styles["knob"]} input, .${styles["wheel"]} input`)) {
		input.addEventListener("pointerdown", function startDrag(event) {
			if (event.button !== 0) return;

			event.preventDefault();
			this.focus({ preventScroll: true });
			this.setPointerCapture(event.pointerId);

			const definition = state.controlDefinitions.get(this.id as RangeId);
			const fraction = definition
				? controlFraction(definition, Number(this.value))
				: (Number(this.value) - Number(this.min)) / (Number(this.max) - Number(this.min));

			state.controlDrags.set(event.pointerId, { input: this, lastY: event.clientY, fraction });
			this.closest(`.${styles["control"]}, .${styles["wheel-control"]}`)?.classList.add(styles["adjusting"]);
		});

		input.addEventListener("pointermove", function moveDrag(event) {
			const drag = state.controlDrags.get(event.pointerId);

			if (!drag) return;

			const definition = state.controlDefinitions.get(this.id as RangeId);
			const min = Number(this.min);
			const max = Number(this.max);
			const step = Number(this.step);

			drag.fraction = clamp(drag.fraction + (drag.lastY - event.clientY) / (event.shiftKey ? 1600 : 160), 0, 1);
			drag.lastY = event.clientY;

			const value = definition?.logarithmic ? min * (max / min) ** drag.fraction : min + (max - min) * drag.fraction;

			this.value = String(min + Math.round((value - min) / step) * step);
			this.dispatchEvent(new Event("input", { bubbles: true }));
		});

		for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"] as const) input.addEventListener(eventName, finishControlDrag);

		input.addEventListener("dblclick", function resetControl() {
			const id = this.id as RangeId;

			this.value = String(state.controlDefinitions.has(id) ? (presets[state.selectedPreset].values[id] ?? defaultValues[id]) : 0);
			this.dispatchEvent(new Event("input", { bubbles: true }));
		});
	}
}

/**
 * Ends a knob or wheel gesture, including capture loss.
 * @param event The completed pointer gesture.
 */
function finishControlDrag(event: PointerEvent): void {
	const drag = state.controlDrags.get(event.pointerId);

	if (!drag) return;

	state.controlDrags.delete(event.pointerId);
	drag.input.closest(`.${styles["control"]}, .${styles["wheel-control"]}`)?.classList.remove(styles["adjusting"]);

	if (drag.input.id === "pitch") setPitch(0);
}

/** Binds the editable controls without changing their native behavior. */
export function setSynthControls(): void {
	setControlsElements();
	setKnobs();

	for (const [id, definition] of state.controlDefinitions) {
		const input = getElement<HTMLInputElement>(`#${id}`);

		input.addEventListener("input", function changeControl() {
			state.values[id] = clamp(Number(this.value), definition.min, definition.max);
			updateControl(this);
			applyAudioSettings();

			if (id !== "volume") state.modified = true;

			updatePatchStatus();
			saveSettings();
		});
	}

	for (const input of document.querySelectorAll<HTMLInputElement>("[name='wave-form']")) {
		input.addEventListener("change", function changeWave() {
			state.mainOscillator.type = this.value as OscillatorType;
			state.currentEngine = "synth";
			state.modified = true;
			updatePatchStatus();
			saveSettings();
		});
	}

	getElement<HTMLSelectElement>("#filter").addEventListener("change", function changeFilter() {
		state.biQuadFilter.type = this.value as BiquadFilterType;
		state.modified = true;
		applyAudioSettings();
		updatePatchStatus();
		saveSettings();
	});
}

/** Refreshes controls after a preset or saved patch is loaded. */
export function renderControls(): void {
	for (const [id] of state.controlDefinitions) {
		const input = getElement<HTMLInputElement>(`#${id}`);

		input.value = String(state.values[id]);
		updateControl(input);
	}

	for (const input of document.querySelectorAll<HTMLInputElement>("[name='wave-form']")) input.checked = input.value === state.mainOscillator.type;

	getElement<HTMLSelectElement>("#filter").value = state.biQuadFilter.type;
	applyAudioSettings();
	updatePatchStatus();
}
