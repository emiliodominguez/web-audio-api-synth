import { styles } from "../shared/styles";
import { state } from "./state";
import { playNote, releaseNote, destroyVoice, resetEffects, applyAudioSettings, audio, setPitch } from "./audio";
import { noteFrequency, noteName, clamp } from "../shared/math";
import { updateScreen } from "../shared/display";
import { keyboardKeys, reducedMotion } from "../constants/html-elements";
import { getElement } from "../shared/dom";
import { updateControl } from "../shared/control-display";
import { noteNames, keyCodes } from "../constants/notes";
import { saveSettings } from "../shared/settings";

/**
 * Starts a note owned by one keyboard, pointer or MIDI source.
 * @param id The input identity.
 * @param midi The MIDI note.
 * @param velocity The playing velocity.
 */
export function handleKeyPress(id: string, midi: number, velocity = 100): void {
	if (state.heldNotes.has(id)) return;

	const oscillator = playNote(noteFrequency(midi), velocity);

	if (!oscillator) return;
	if (state.pressedNote[id]) releaseNote(state.pressedNote[id], 0.03);

	state.heldNotes.set(id, midi);
	state.pressedNote[id] = oscillator;
	updateScreen("note", noteName(midi));
	updateKeyLights();
}

/**
 * Lifts one input without interrupting other owners of the same pitch.
 * @param id The input identity.
 * @param force Whether cancellation should bypass the sustain pedal.
 */
export function handleKeyRelease(id: string, force = false): void {
	state.heldNotes.delete(id);

	if (force || (!state.sustain && state.pedals.size === 0)) {
		releaseNote(state.pressedNote[id], force ? 0.035 : state.values["release-time"]);
		delete state.pressedNote[id];
	}

	updateKeyLights();
}

/** Updates piano feedback without rebuilding focused keys. */
function updateKeyLights(): void {
	const playing = new Set(state.heldNotes.values());

	for (const key of keyboardKeys.querySelectorAll<HTMLButtonElement>(`.${styles["key"]}`)) {
		const active = playing.has(Number(key.dataset.midi));

		key.classList.toggle(styles["playing"], active);
		key.setAttribute("aria-pressed", String(active));
	}

	if (!state.heldNotes.size) updateScreen("note", "—");
}

/** Releases notes when all sustain sources have lifted. */
export function updateSustain(): void {
	const enabled = state.sustain || state.pedals.size > 0;

	getElement("#sustain-button").setAttribute("aria-pressed", String(enabled));

	if (!enabled) for (const id of Object.keys(state.pressedNote)) if (!state.heldNotes.has(id)) handleKeyRelease(id);
}

/** Clears all input ownership on blur, cancellation and preset changes. */
export function releasePerformance(): void {
	state.heldNotes.clear();
	state.pointers.clear();
	state.pedals.clear();
	state.bendKeys.clear();
	state.controlDrags.clear();
	state.sustain = false;

	for (const voice of state.liveVoices) releaseNote(voice.oscillator, 0.035);
	for (const id of Object.keys(state.pressedNote)) delete state.pressedNote[id];
	for (const control of document.querySelectorAll(`.${styles["adjusting"]}`)) control.classList.remove(styles["adjusting"]);

	updateSustain();
	setPitch(0);
	updateKeyLights();
}

/** Stops all notes and clears feedback tails. */
export function panic(): void {
	releasePerformance();

	if (!audio.context) return;

	for (const voice of [...state.liveVoices]) destroyVoice(voice);

	resetEffects();
	applyAudioSettings();
}

/** Builds the piano keys from C3 through C7. */
export function setSynthKeys(): void {
	const fragment = document.createDocumentFragment();
	let whiteKeys = 0;

	for (let midi = 48; midi <= 96; midi++) {
		const name = noteNames[midi % 12];
		const key = document.createElement("button");
		const label = document.createElement("span");
		const shortcut = document.createElement("kbd");
		const sharp = name.includes("#");

		key.type = "button";
		key.className = sharp ? `${styles["key"]} ${styles["sharp"]}` : styles["key"];
		key.dataset.note = name;
		key.dataset.midi = String(midi);
		key.dataset.frequency = String(noteFrequency(midi));
		key.style.setProperty("--key-position", String(whiteKeys));
		key.setAttribute("aria-label", noteName(midi));
		key.setAttribute("aria-pressed", "false");
		key.tabIndex = midi === 60 ? 0 : -1;
		label.className = styles["note-label"];
		label.textContent = name === "C" ? noteName(midi) : name;
		key.append(shortcut, label);
		fragment.append(key);

		if (!sharp) whiteKeys++;
	}

	keyboardKeys.replaceChildren(fragment);
	keyboardKeys.style.setProperty("--white-keys", String(whiteKeys));
	updateKeyboardOctave();
}

/** Updates shortcut labels and keeps the computer keyboard range visible. */
function updateKeyboardOctave(): void {
	for (const key of keyboardKeys.querySelectorAll<HTMLButtonElement>(`.${styles["key"]}`)) {
		const offset = Number(key.dataset.midi) - (state.keyboardOctave + 1) * 12;
		const code = keyCodes[offset];

		key.querySelector("kbd")!.textContent = code ? code.replace("Key", "").replace("Semicolon", ";") : "";
		key.classList.toggle(styles["mapped"], Boolean(code));
	}

	getElement<HTMLOutputElement>("#octave-value").value = `C${state.keyboardOctave}`;
	getElement<HTMLButtonElement>("#octave-down").disabled = state.keyboardOctave === 3;
	getElement<HTMLButtonElement>("#octave-up").disabled = state.keyboardOctave === 5;
}

/**
 * Derives touch velocity from depth on the key, or pen pressure.
 * @param event The playing gesture.
 * @param key The key under the pointer.
 * @returns A MIDI velocity.
 */
function pointerVelocity(event: PointerEvent, key: HTMLElement): number {
	if (event.pointerType === "pen" && event.pressure) return 40 + event.pressure * 87;

	const rect = key.getBoundingClientRect();

	return clamp(55 + ((event.clientY - rect.top) / rect.height) * 72, 45, 127);
}

/**
 * Detects native text entry and choice controls.
 * @param target The focused event target.
 * @returns Whether typing should stay inside the control.
 */
function isEditing(target: EventTarget | null): boolean {
	return (
		target instanceof Element &&
		Boolean(target.closest('select, textarea, [contenteditable="true"], input:not([type="range"]):not([type="radio"]):not([type="checkbox"])'))
	);
}

/** Sets up multi-pointer glissando and focus-safe keyboard playing. */
export function setPerformanceControls(): void {
	getElement<HTMLButtonElement>("#controls-toggle").addEventListener("click", function toggleControls() {
		const expanded = getElement(`.${styles["container"]}`).classList.toggle(styles["controls-open"]);

		this.setAttribute("aria-expanded", String(expanded));
		this.querySelector("span")!.textContent = expanded ? "−" : "+";
	});

	keyboardKeys.addEventListener("pointerdown", function pressKey(event) {
		if (event.button !== 0 || !(event.target instanceof Element)) return;

		const key = event.target.closest<HTMLButtonElement>(`.${styles["key"]}`);

		if (!key) return;

		event.preventDefault();
		keyboardKeys.focus({ preventScroll: true });
		keyboardKeys.setPointerCapture(event.pointerId);
		state.pointers.set(event.pointerId, Number(key.dataset.midi));
		handleKeyPress(`pointer-${event.pointerId}`, Number(key.dataset.midi), pointerVelocity(event, key));
	});

	keyboardKeys.addEventListener("pointermove", function slideKey(event) {
		if (!state.pointers.has(event.pointerId)) return;
		if (event.pointerType === "mouse" && event.buttons === 0) {
			finishKeyPointer(event);
			return;
		}

		const key = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLButtonElement>(`.${styles["key"]}`);
		const midi = key && keyboardKeys.contains(key) ? Number(key.dataset.midi) : null;

		if (state.pointers.get(event.pointerId) === midi) return;

		handleKeyRelease(`pointer-${event.pointerId}`);
		state.pointers.set(event.pointerId, midi);

		if (midi !== null && key) handleKeyPress(`pointer-${event.pointerId}`, midi, pointerVelocity(event, key));
	});

	for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"] as const) keyboardKeys.addEventListener(eventName, finishKeyPointer);

	keyboardKeys.addEventListener("click", function accessibleKey(event) {
		if (event.detail !== 0 || !(event.target instanceof Element)) return;

		const key = event.target.closest<HTMLButtonElement>(`.${styles["key"]}`);

		if (!key) return;

		const id = `accessible-${key.dataset.midi}`;

		handleKeyPress(id, Number(key.dataset.midi));
		window.setTimeout(function releaseAccessibleKey() {
			handleKeyRelease(id);
		}, 220);
	});

	document.addEventListener("keydown", function keyboardDown(event) {
		if (event.code === "Escape") {
			panic();
			return;
		}
		if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing || isEditing(event.target)) return;

		const target = event.target instanceof HTMLElement ? event.target : null;
		const key = target?.closest<HTMLButtonElement>(`.${styles["key"]}`);

		if (key && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.code)) {
			event.preventDefault();

			const keys = [...keyboardKeys.querySelectorAll<HTMLButtonElement>(`.${styles["key"]}`)];
			const index =
				event.code === "Home"
					? 0
					: event.code === "End"
						? keys.length - 1
						: clamp(keys.indexOf(key) + (event.code === "ArrowRight" ? 1 : -1), 0, keys.length - 1);

			for (const item of keys) item.tabIndex = -1;

			keys[index].tabIndex = 0;
			keys[index].focus({ preventScroll: true });
			keys[index].scrollIntoView({ block: "nearest", inline: "nearest" });

			return;
		}

		const offset = keyCodes.indexOf(event.code);

		if (offset !== -1) {
			event.preventDefault();
			handleKeyPress(`key-${event.code}`, (state.keyboardOctave + 1) * 12 + offset);
		} else if (event.code === "Enter" && key) {
			event.preventDefault();
			handleKeyPress("native-Enter", Number(key.dataset.midi));
		} else if (event.code === "Space" && (!target?.closest("button") || key)) {
			event.preventDefault();
			state.pedals.add("keyboard");
			updateSustain();
		} else if (["ArrowLeft", "ArrowRight"].includes(event.code) && !target?.matches('input[type="range"], input[type="radio"]')) {
			event.preventDefault();
			state.bendKeys.add(event.code);
			setPitch((state.bendKeys.has("ArrowRight") ? 200 : 0) - (state.bendKeys.has("ArrowLeft") ? 200 : 0));
		}
	});

	document.addEventListener("keyup", function keyboardUp(event) {
		handleKeyRelease(`key-${event.code}`);

		if (event.code === "Enter") handleKeyRelease("native-Enter");
		if (event.code === "Space") {
			state.pedals.delete("keyboard");
			updateSustain();
		}
		if (state.bendKeys.delete(event.code)) setPitch((state.bendKeys.has("ArrowRight") ? 200 : 0) - (state.bendKeys.has("ArrowLeft") ? 200 : 0));
	});

	document.addEventListener("focusin", function focusChanged(event) {
		if (!isEditing(event.target)) return;

		for (const id of [...state.heldNotes.keys()]) if (id.startsWith("key-") || id === "native-Enter") handleKeyRelease(id, true);

		state.pedals.delete("keyboard");
		state.bendKeys.clear();
		setPitch(0);
		updateSustain();
	});

	window.addEventListener("blur", releasePerformance);
	window.addEventListener("pagehide", panic);
	document.addEventListener("visibilitychange", function visibilityChanged() {
		if (document.hidden) panic();
	});

	getElement("#sustain-button").addEventListener("click", function latchSustain() {
		state.sustain = !state.sustain;
		updateSustain();
	});
	getElement("#panic-button").addEventListener("click", panic);
	getElement<HTMLInputElement>("#pitch").addEventListener("input", function bendPitch() {
		setPitch(Number(this.value));
	});

	for (const eventName of ["keyup", "blur"])
		getElement("#pitch").addEventListener(eventName, function resetPitch() {
			setPitch(0);
		});

	getElement<HTMLInputElement>("#modulation").addEventListener("input", function changeModulation() {
		state.modulation = Number(this.value);
		updateControl(this);
		applyAudioSettings();
	});

	for (const [id, direction] of [
		["octave-down", -1],
		["octave-up", 1],
	] as const)
		getElement(`#${id}`).addEventListener("click", function changeOctave() {
			releasePerformance();
			state.keyboardOctave = clamp(state.keyboardOctave + direction, 3, 5);
			updateKeyboardOctave();
			getElement<HTMLButtonElement>(`.${styles["key"]}[data-midi="${(state.keyboardOctave + 1) * 12}"]`).scrollIntoView({
				block: "nearest",
				inline: "center",
				behavior: reducedMotion.matches ? "instant" : "smooth",
			});
			saveSettings();
		});

	for (const [id, direction] of [
		["keys-left", -1],
		["keys-right", 1],
	] as const)
		getElement(`#${id}`).addEventListener("click", function scrollKeys() {
			const scroller = getElement(`.${styles["keyboard-scroll"]}`);

			scroller.scrollBy({ left: direction * scroller.clientWidth * 0.75, behavior: reducedMotion.matches ? "instant" : "smooth" });
		});

	getElement(`.${styles["keyboard-scroll"]}`).addEventListener("scroll", updateKeyboardNavigation);
	window.addEventListener("resize", updateKeyboardNavigation);
	updateControl(getElement("#pitch"));
	updateControl(getElement("#modulation"));
	requestAnimationFrame(updateKeyboardNavigation);
}

/**
 * Releases a captured pointer on every completion path.
 * @param event The pointer release or cancellation.
 */
function finishKeyPointer(event: PointerEvent): void {
	if (!state.pointers.has(event.pointerId)) return;

	state.pointers.delete(event.pointerId);
	handleKeyRelease(`pointer-${event.pointerId}`, event.type !== "pointerup");
}

/** Shows keybed scroll controls only when needed. */
function updateKeyboardNavigation(): void {
	const scroller = getElement(`.${styles["keyboard-scroll"]}`);

	getElement(`.${styles["keyboard-navigation"]}`).hidden = scroller.scrollWidth <= scroller.clientWidth + 1;
	getElement<HTMLButtonElement>("#keys-left").disabled = scroller.scrollLeft < 1;
	getElement<HTMLButtonElement>("#keys-right").disabled = scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 1;
}
