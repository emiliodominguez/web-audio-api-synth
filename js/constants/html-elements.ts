import { getElement } from "../shared/dom";

export const keyboardControls = getElement<HTMLDivElement>("#keyboard-controls");

export const keyboardKeys = getElement<HTMLDivElement>("#keyboard-keys");

export const screenData = getElement<HTMLUListElement>("#screen-data");

export const screenDataItems = Object.freeze({
	volume: { id: "screen-volume" },
	note: { id: "screen-note" },
	midiAccess: { id: "screen-midi-access" },
});

export const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
