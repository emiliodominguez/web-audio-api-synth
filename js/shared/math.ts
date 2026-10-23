import { noteNames } from "../constants/notes";

/**
 * Keeps a control value inside its range.
 * @param value The candidate value.
 * @param min The lower limit.
 * @param max The upper limit.
 * @returns A finite value inside the range.
 */
export function clamp(value: number, min: number, max: number): number {
	return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
}

/**
 * Converts a MIDI note to its frequency.
 * @param note The MIDI note number.
 * @returns The frequency in Hz.
 */
export function noteFrequency(note: number): number {
	return 440 * 2 ** ((note - 69) / 12);
}

/**
 * Formats a note for the keys and display.
 * @param note The MIDI note number.
 * @returns The note name and octave.
 */
export function noteName(note: number): string {
	return `${noteNames[note % 12]}${Math.floor(note / 12) - 1}`;
}
