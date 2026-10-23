import type { RangeControl, RadioControl, RangeId } from "../types";

export const controlsGroups: readonly { name: string; id: string; controls: (RangeControl | RadioControl)[] }[] = Object.freeze([
	{
		name: "Master",
		id: "master",
		controls: [{ type: "range", class: "bar", label: "Master volume", id: "volume", min: 0, max: 1, step: 0.01 }],
	},
	{
		name: "Oscillator",
		id: "oscillator",
		controls: [
			{
				type: "radio",
				class: "radio",
				label: "Wave form",
				id: "wave-form",
				options: [
					{ label: "Sine", value: "sine", symbol: "∿" },
					{ label: "Triangle", value: "triangle", symbol: "⋀" },
					{ label: "Sawtooth", value: "sawtooth", symbol: "⩘" },
					{ label: "Square", value: "square", symbol: "⊓" },
				],
			},
			{ type: "knob", class: "knob", label: "Detune", id: "detune", min: 0, max: 24, step: 0.1, unit: "ct" },
		],
	},
	{
		name: "Filter",
		id: "tone",
		controls: [
			{
				type: "select",
				class: "select",
				label: "Filter type",
				id: "filter",
				options: [
					{ label: "Low pass", value: "lowpass" },
					{ label: "High pass", value: "highpass" },
					{ label: "Band pass", value: "bandpass" },
					{ label: "Low shelf", value: "lowshelf" },
					{ label: "High shelf", value: "highshelf" },
					{ label: "Peaking", value: "peaking" },
					{ label: "Notch", value: "notch" },
				],
			},
			{ type: "knob", class: "knob", label: "Cutoff", id: "filter-amount", min: 80, max: 16000, step: 1, unit: "Hz", logarithmic: true },
			{ type: "knob", class: "knob", label: "Resonance", id: "filter-q", min: 0.1, max: 12, step: 0.1 },
			{ type: "knob", class: "knob", label: "Gain", id: "filter-gain", min: -18, max: 18, step: 0.1, unit: "dB" },
		],
	},
	{
		name: "Envelope",
		id: "envelope",
		controls: [
			{ type: "knob", class: "knob", label: "Attack", id: "attack-time", min: 0.002, max: 1.2, step: 0.001, unit: "s", logarithmic: true },
			{ type: "knob", class: "knob", label: "Decay", id: "note-length", min: 0.15, max: 5, step: 0.01, unit: "s", logarithmic: true },
			{ type: "knob", class: "knob", label: "Release", id: "release-time", min: 0.02, max: 3, step: 0.01, unit: "s", logarithmic: true },
		],
	},
	{
		name: "Effects",
		id: "effects",
		controls: [
			{ type: "knob", class: "knob", label: "Vibrato", id: "vibrato-amount", min: 0, max: 30, step: 0.1, unit: "ct" },
			{ type: "knob", class: "knob", label: "Rate", id: "vibrato-speed", min: 0.2, max: 12, step: 0.1, unit: "Hz" },
			{ type: "knob", class: "knob", label: "Reverb", id: "reverb", min: 0, max: 0.6, step: 0.01 },
			{ type: "knob", class: "knob", label: "Delay", id: "delay-amount", min: 0, max: 0.6, step: 0.01 },
			{ type: "knob", class: "knob", label: "Time", id: "delay-time", min: 0.06, max: 0.8, step: 0.01, unit: "s" },
			{ type: "knob", class: "knob", label: "Feedback", id: "feedback", min: 0, max: 0.72, step: 0.01 },
		],
	},
]);

export const defaultValues: Readonly<Record<RangeId, number>> = Object.freeze({
	volume: 0.65,
	detune: 3,
	"filter-amount": 9500,
	"filter-q": 0.5,
	"filter-gain": 0,
	"attack-time": 0.003,
	"release-time": 0.28,
	"note-length": 2.5,
	"vibrato-amount": 0,
	"vibrato-speed": 5,
	"delay-amount": 0,
	"delay-time": 0.3,
	feedback: 0.25,
	reverb: 0.16,
});
