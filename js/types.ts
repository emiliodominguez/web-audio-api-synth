export type Engine = "piano" | "electric" | "lead" | "organ" | "pad" | "synth";

export type RangeId =
	| "volume"
	| "detune"
	| "filter-amount"
	| "filter-q"
	| "filter-gain"
	| "attack-time"
	| "release-time"
	| "note-length"
	| "vibrato-amount"
	| "vibrato-speed"
	| "delay-amount"
	| "delay-time"
	| "feedback"
	| "reverb";

export interface RangeControl {
	type: "range" | "knob";
	class: string;
	label: string;
	id: RangeId;
	min: number;
	max: number;
	step: number;
	unit?: string;
	logarithmic?: boolean;
}

export interface RadioControl {
	type: "radio" | "select";
	class: string;
	label: string;
	id: "wave-form" | "filter";
	options: { label: string; value: string; symbol?: string }[];
}

export interface Preset {
	name: string;
	family: string;
	engine: Engine;
	wave: OscillatorType;
	values: Partial<Record<RangeId, number>>;
}

export interface SynthVoice {
	oscillator: OscillatorNode;
	sources: AudioScheduledSourceNode[];
	nodes: AudioNode[];
	pitches: { param: AudioParam; base: number }[];
	gain: GainNode;
	filter: BiquadFilterNode;
	lfo: OscillatorNode;
	lfoGain: GainNode;
	start: number;
	attack: number;
	decay: number;
	peak: number;
	sustain: number;
	percussive: boolean;
	released: boolean;
	destroyed: boolean;
	releaseStart?: number;
	releaseLevel?: number;
	releaseDuration?: number;
	cleanup?: number;
}
