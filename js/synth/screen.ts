import { reducedMotion } from "../constants/html-elements";
import { presets } from "../constants/presets";
import { state } from "./state";
import { getElement } from "../shared/dom";
import { audio } from "./audio";

const scopeData = new Uint8Array(1024);

/** Reflects the chosen sound and marks edits without discarding them. */
export function updatePatchStatus(): void {
	const preset = presets[state.selectedPreset];

	getElement("#screen-name").textContent = preset.name;
	getElement("#screen-program").textContent =
		`${String(state.selectedPreset + 1).padStart(2, "0")} / ${state.currentEngine === "synth" ? "Analog" : preset.family}${state.modified ? " *" : ""}`;
	getElement("#patch-status").textContent = `${preset.name}${state.modified ? " · edited" : " · ready"}`;

	for (const button of document.querySelectorAll<HTMLButtonElement>("[data-preset]"))
		button.setAttribute("aria-pressed", String(Number(button.dataset.preset) === state.selectedPreset));
}

/** Draws the actual output waveform, voice count and level meter. */
export function drawScope(): void {
	const canvas = getElement<HTMLCanvasElement>("#screen-scope");
	const context = canvas.getContext("2d");

	if (!context) return;

	context.clearRect(0, 0, canvas.width, canvas.height);
	context.strokeStyle = "#b3ded51a";
	context.lineWidth = 1;

	for (let x = 0; x < canvas.width; x += 30) {
		context.beginPath();
		context.moveTo(x, 0);
		context.lineTo(x, canvas.height);
		context.stroke();
	}

	let energy = 0;

	if (audio.analyser) {
		audio.analyser.getByteTimeDomainData(scopeData);
		for (const sample of scopeData) energy += ((sample - 128) / 128) ** 2;
	}

	context.beginPath();
	context.strokeStyle = "#b5e5d8";
	context.lineWidth = 2;

	for (let i = 0; i < scopeData.length; i++) {
		const x = (i / (scopeData.length - 1)) * canvas.width;
		const y = canvas.height / 2 + (audio.context && !reducedMotion.matches ? (scopeData[i] - 128) * 1.2 : 0);

		if (i === 0) context.moveTo(x, y);
		else context.lineTo(x, y);
	}

	context.stroke();
	getElement("#output-level").style.transform = `scaleX(${Math.min(1, Math.sqrt(energy / scopeData.length) * 5)})`;
	getElement("#screen-voices").textContent = `${state.liveVoices.size} ${state.liveVoices.size === 1 ? "voice" : "voices"}`;
	requestAnimationFrame(drawScope);
}
