import { getElement } from "../shared/dom";
import { startAudio, setPitch } from "./audio";
import { updateScreen } from "../shared/display";
import { state } from "./state";
import { handleKeyRelease, updateSustain, handleKeyPress, panic } from "./keys";

let midiAccess: MIDIAccess | undefined;

let midiPending = false;

/** Requests MIDI only when Connect is clicked. */
export async function setMidiAccess(): Promise<void> {
	if (midiPending) return;

	if (!navigator.requestMIDIAccess) {
		getElement("#status-message").textContent = "MIDI needs a supported browser on localhost or HTTPS. Computer keys and touch are ready.";
		return;
	}

	midiPending = true;

	try {
		midiAccess = await navigator.requestMIDIAccess();
		midiAccess.onstatechange = bindMidiInputs;
		bindMidiInputs();
		startAudio();
	} catch {
		getElement("#status-message").textContent = "MIDI permission was not granted. You can still use the on-screen keyboard.";
		updateScreen("midiAccess", "MIDI off");
	} finally {
		midiPending = false;
	}
}

/** Attaches new MIDI inputs and releases notes from disconnected devices. */
function bindMidiInputs(): void {
	if (!midiAccess) return;

	const connected = new Set<string>();

	for (const input of midiAccess.inputs.values()) {
		if (input.state !== "connected") continue;

		connected.add(input.id);
		input.onmidimessage = function midiMessage(event) {
			handleMidiMessage(input.id, event.data);
		};
	}

	for (const id of new Set([...state.heldNotes.keys(), ...Object.keys(state.pressedNote)])) {
		if (
			id.startsWith("midi:") &&
			![...connected].some(function ownsNote(device) {
				return id.startsWith(`midi:${device}:`);
			})
		)
			handleKeyRelease(id, true);
	}

	for (const id of state.pedals)
		if (
			id.startsWith("midi:") &&
			![...connected].some(function ownsPedal(device) {
				return id.startsWith(`midi:${device}:`);
			})
		)
			state.pedals.delete(id);

	updateSustain();
	updateScreen("midiAccess", connected.size ? `MIDI ${connected.size}` : "MIDI waiting");
	getElement("#midi-button").textContent = connected.size ? "MIDI connected" : "Find MIDI";
}

/**
 * Handles all MIDI channels, including zero-velocity note-offs.
 * @param device The input identity.
 * @param data The MIDI message bytes.
 */
function handleMidiMessage(device: string, data: Uint8Array | null): void {
	if (!data || data.length < 2) return;

	const [status, note, velocity = 0] = data;
	const command = status & 0xf0;
	const prefix = `midi:${device}:${status & 0x0f}:`;

	if (command === 0x90 && velocity > 0) handleKeyPress(prefix + note, note, velocity);
	else if (command === 0x80 || command === 0x90) handleKeyRelease(prefix + note);
	else if (command === 0xb0 && note === 64) {
		if (velocity >= 64) state.pedals.add(prefix);
		else state.pedals.delete(prefix);
		updateSustain();
	} else if (command === 0xe0) setPitch(((((velocity << 7) | note) - 8192) / 8192) * 200);
	else if (command === 0xb0 && note === 1) {
		const input = getElement<HTMLInputElement>("#modulation");

		input.value = String((velocity / 127) * 100);
		input.dispatchEvent(new Event("input"));
	} else if (command === 0xb0 && (note === 120 || note === 123)) panic();
}
