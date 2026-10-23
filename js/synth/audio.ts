import { styles } from "../shared/styles";
import { state } from "./state";
import { getElement } from "../shared/dom";
import { updateScreen } from "../shared/display";
import type { SynthVoice } from "../types";
import { clamp } from "../shared/math";
import { updateControl } from "../shared/control-display";

let audioContext: AudioContext;
let masterVolume: GainNode;
let voiceBus: GainNode;
let compressor: DynamicsCompressorNode;
let analyser: AnalyserNode;
let delay: DelayNode;
let delayAmountGain: GainNode;
let feedback: GainNode;
let reverbAmountGain: GainNode;
let effects: AudioNode[] = [];
let impulse: AudioBuffer;
let noise: AudioBuffer;
let reedWave: PeriodicWave;

/** Opens audio from a playing gesture. @returns Whether the graph is ready. */
export function startAudio(): boolean {
	try {
		if (!audioContext) {
			audioContext = new AudioContext({ latencyHint: "interactive" });
			masterVolume = audioContext.createGain();
			masterVolume.gain.value = state.values.volume ** 1.4 * 0.8;
			voiceBus = audioContext.createGain();
			compressor = audioContext.createDynamicsCompressor();
			analyser = audioContext.createAnalyser();
			compressor.threshold.value = -18;
			compressor.knee.value = 20;
			compressor.ratio.value = 4;
			compressor.attack.value = 0.003;
			compressor.release.value = 0.2;
			analyser.fftSize = 1024;

			const lowCut = audioContext.createBiquadFilter();

			lowCut.type = "highpass";
			lowCut.frequency.value = 24;
			voiceBus.connect(lowCut).connect(compressor).connect(masterVolume).connect(analyser).connect(audioContext.destination);
			impulse = audioContext.createBuffer(2, audioContext.sampleRate * 1.8, audioContext.sampleRate);
			noise = audioContext.createBuffer(1, audioContext.sampleRate * 0.06, audioContext.sampleRate);

			for (let channel = 0; channel < 2; channel++) {
				const data = impulse.getChannelData(channel);

				for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
			}

			const noiseData = noise.getChannelData(0);

			for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;

			reedWave = audioContext.createPeriodicWave(
				new Float32Array(12),
				new Float32Array([0, 1, 0.5, 0.3, 0.2, 0.12, 0.09, 0.07, 0.04, 0.03, 0.02, 0.01]),
			);
			resetEffects();
			audioContext.addEventListener("statechange", updateAudioStatus);
			applyAudioSettings();
		}

		if (audioContext.state !== "running")
			audioContext.resume().catch(function audioFailed() {
				getElement("#status-message").textContent = "Audio could not start. Touch a key to try again.";
			});

		return true;
	} catch {
		getElement("#status-message").textContent = "Web Audio is unavailable. Try a current browser.";

		return false;
	}
}

/** Rebuilds stereo reverb and filtered feedback delay, clearing old tails. */
export function resetEffects(): void {
	if (delayAmountGain) voiceBus.disconnect(delayAmountGain);
	if (reverbAmountGain) voiceBus.disconnect(reverbAmountGain);

	for (const node of effects) node.disconnect();

	delay = audioContext.createDelay(1);
	delayAmountGain = audioContext.createGain();
	feedback = audioContext.createGain();
	reverbAmountGain = audioContext.createGain();
	delay.delayTime.value = state.values["delay-time"];
	delayAmountGain.gain.value = state.values["delay-amount"];
	feedback.gain.value = state.values.feedback;
	reverbAmountGain.gain.value = state.values.reverb;

	const echoFilter = audioContext.createBiquadFilter();
	const convolver = audioContext.createConvolver();
	const roomFilter = audioContext.createBiquadFilter();
	const preDelay = audioContext.createDelay();

	echoFilter.frequency.value = 3400;
	roomFilter.frequency.value = 6500;
	preDelay.delayTime.value = 0.016;
	convolver.buffer = impulse;
	voiceBus.connect(delayAmountGain).connect(delay).connect(echoFilter).connect(compressor);
	echoFilter.connect(feedback).connect(delay);
	voiceBus.connect(reverbAmountGain).connect(preDelay).connect(convolver).connect(roomFilter).connect(compressor);
	effects = [delayAmountGain, delay, feedback, echoFilter, reverbAmountGain, preDelay, convolver, roomFilter];
}

/** Reflects the browser's real audio state. */
function updateAudioStatus(): void {
	const running = audioContext?.state === "running";

	getElement("#audio-light").classList.toggle(styles["on"], running);
	getElement("#audio-status").textContent = running ? "Ready to play" : "Touch a key to start";
}

/** Smooths control changes and updates active voices. */
export function applyAudioSettings(): void {
	updateScreen("volume", `VOL ${Math.round(state.values.volume * 100)}%`);

	if (!audioContext) return;

	const now = audioContext.currentTime;

	masterVolume.gain.setTargetAtTime(state.values.volume ** 1.4 * 0.8, now, 0.015);
	delayAmountGain.gain.setTargetAtTime(state.values["delay-amount"], now, 0.02);
	delay.delayTime.setTargetAtTime(state.values["delay-time"], now, 0.04);
	feedback.gain.setTargetAtTime(state.values.feedback, now, 0.02);
	reverbAmountGain.gain.setTargetAtTime(state.values.reverb, now, 0.02);

	for (const voice of state.liveVoices) {
		voice.filter.type = state.biQuadFilter.type;
		voice.filter.frequency.setTargetAtTime(state.values["filter-amount"], now, 0.025);
		voice.filter.Q.setTargetAtTime(state.values["filter-q"], now, 0.025);
		voice.filter.gain.setTargetAtTime(state.values["filter-gain"], now, 0.025);
		voice.lfo.frequency.setTargetAtTime(state.values["vibrato-speed"], now, 0.025);
		voice.lfoGain.gain.setTargetAtTime(state.values["vibrato-amount"] + state.modulation * 0.4, now, 0.025);
	}
}

/**
 * Adds one partial to a voice, retaining every node for cleanup.
 * @param voice The parent voice.
 * @param type The waveform.
 * @param frequency The partial frequency.
 * @param level The partial gain.
 * @param cents The detune offset.
 * @param decay The optional partial decay.
 * @returns The started oscillator.
 */
function addOscillator(
	voice: SynthVoice,
	type: OscillatorType | PeriodicWave,
	frequency: number,
	level: number,
	cents = 0,
	decay = 0,
): OscillatorNode {
	const oscillator = voice.sources.length ? audioContext.createOscillator() : voice.oscillator;
	const gain = audioContext.createGain();

	if (typeof type === "string") oscillator.type = type as OscillatorType;
	else oscillator.setPeriodicWave(type);

	oscillator.frequency.value = frequency;
	oscillator.detune.value = cents + state.pitch;
	gain.gain.setValueAtTime(level, voice.start);

	if (decay) gain.gain.exponentialRampToValueAtTime(0.0001, voice.start + decay);

	oscillator.connect(gain).connect(voice.filter);
	voice.sources.push(oscillator);
	voice.nodes.push(gain);
	voice.pitches.push({ param: oscillator.detune, base: cents });
	oscillator.start(voice.start);

	return oscillator;
}

/**
 * Plays a velocity-sensitive voice. Release it with releaseNote.
 * @param frequency The note frequency.
 * @param velocity The MIDI velocity, from 1 to 127.
 * @returns The fundamental oscillator, preserving the original public API.
 */
export function playNote(frequency: number, velocity = 100): OscillatorNode | undefined {
	if (!startAudio() || !Number.isFinite(frequency) || frequency <= 0) return;

	while (state.liveVoices.size >= 24) {
		const oldest =
			[...state.liveVoices].find(function releasedVoice(voice) {
				return voice.released;
			}) || state.liveVoices.values().next().value;

		if (oldest) destroyVoice(oldest);
	}

	const now = audioContext.currentTime;
	const filter = audioContext.createBiquadFilter();
	const gain = audioContext.createGain();
	const panner = audioContext.createStereoPanner();
	const lfo = audioContext.createOscillator();
	const lfoGain = audioContext.createGain();
	const strength = clamp(velocity / 127, 0.01, 1);
	const percussive = state.currentEngine === "piano" || state.currentEngine === "electric";
	const fundamental = audioContext.createOscillator();
	const voice: SynthVoice = {
		oscillator: fundamental,
		sources: [],
		nodes: [filter, gain, panner, lfoGain],
		pitches: [],
		gain,
		filter,
		lfo,
		lfoGain,
		start: now,
		attack: state.values["attack-time"],
		decay: state.values["note-length"],
		peak: strength ** 1.4 * (percussive ? 0.37 : 0.2),
		sustain: 0.72,
		percussive,
		released: false,
		destroyed: false,
	};

	filter.type = state.biQuadFilter.type;
	filter.frequency.value = state.values["filter-amount"] * (0.65 + strength * 0.35);
	filter.Q.value = state.values["filter-q"];
	filter.gain.value = state.values["filter-gain"];
	panner.pan.value = clamp(Math.log2(frequency / 440) * 0.12, -0.28, 0.28);
	filter.connect(gain).connect(panner).connect(voiceBus);
	gain.gain.setValueAtTime(0, now);
	gain.gain.linearRampToValueAtTime(voice.peak, now + voice.attack);
	gain.gain.exponentialRampToValueAtTime(percussive ? 0.0001 : voice.peak * voice.sustain, now + voice.attack + voice.decay);

	const detune = state.values.detune;

	if (state.currentEngine === "piano") {
		voice.oscillator = addOscillator(voice, "sine", frequency, 0.78);
		addOscillator(voice, "sine", frequency * 2.001, 0.28 * strength, detune * 0.3, 1.8);
		addOscillator(voice, "sine", frequency * 3.006, 0.15 * strength, -detune, 0.9);
		addOscillator(voice, "sine", frequency * 4.012, 0.08 * strength ** 2, detune, 0.4);
		addOscillator(voice, "sine", frequency * 6.025, 0.035 * strength ** 2, 0, 0.15);

		const hammer = audioContext.createBufferSource();
		const hammerGain = audioContext.createGain();

		hammer.buffer = noise;
		hammerGain.gain.setValueAtTime(0.035 * strength ** 2, now);
		hammerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
		hammer.connect(hammerGain).connect(filter);
		hammer.start(now);
		hammer.stop(now + 0.03);
		voice.sources.push(hammer);
		voice.nodes.push(hammerGain);
	} else if (state.currentEngine === "electric") {
		voice.oscillator = addOscillator(voice, "sine", frequency, 0.85, -detune / 2);

		const modulator = audioContext.createOscillator();
		const depth = audioContext.createGain();

		modulator.frequency.value = frequency * 2;
		modulator.detune.value = state.pitch;
		depth.gain.setValueAtTime(frequency * (0.3 + strength ** 2 * 2), now);
		depth.gain.exponentialRampToValueAtTime(frequency * 0.015, now + 1.1);
		modulator.connect(depth).connect(voice.oscillator.frequency);
		modulator.start(now);
		voice.sources.push(modulator);
		voice.nodes.push(depth);
		voice.pitches.push({ param: modulator.detune, base: 0 });
		addOscillator(voice, "sine", frequency, 0.14, detune);
	} else if (state.currentEngine === "organ") {
		voice.oscillator = addOscillator(voice, reedWave, frequency, 0.5, -detune);
		addOscillator(voice, reedWave, frequency, 0.35, detune);
		addOscillator(voice, "sine", frequency / 2, 0.2);
	} else if (state.currentEngine === "lead") {
		voice.oscillator = addOscillator(voice, "sawtooth", frequency, 0.45, -detune);
		addOscillator(voice, "square", frequency, 0.22, detune);
		addOscillator(voice, "triangle", frequency / 2, 0.25);
		filter.frequency.setValueAtTime(state.values["filter-amount"] * 1.7, now);
		filter.frequency.exponentialRampToValueAtTime(state.values["filter-amount"], now + 0.16);
	} else {
		voice.oscillator = addOscillator(voice, state.mainOscillator.type, frequency, 0.55, -detune);
		addOscillator(voice, state.mainOscillator.type, frequency, 0.35, detune);
		if (state.currentEngine === "pad") addOscillator(voice, "sine", frequency / 2, 0.24);
	}

	lfo.frequency.value = state.values["vibrato-speed"];
	lfoGain.gain.setValueAtTime(0, now);
	lfoGain.gain.setTargetAtTime(state.values["vibrato-amount"] + state.modulation * 0.4, now + 0.08, 0.08);
	lfo.connect(lfoGain);

	for (const target of voice.pitches) lfoGain.connect(target.param);

	lfo.start(now);
	voice.sources.push(lfo);
	state.voiceLookup.set(voice.oscillator, voice);
	state.liveVoices.add(voice);
	voice.oscillator.onended = function voiceEnded() {
		destroyVoice(voice);
	};

	if (percussive) {
		for (const source of voice.sources) {
			try {
				source.stop(now + voice.attack + voice.decay + 0.1);
			} catch {
				/* Transient already scheduled. */
			}
		}
	}

	return voice.oscillator;
}

/**
 * Releases a voice through its envelope, without a dry bypass.
 * @param oscillator The note returned by playNote.
 * @param release The optional shortened release.
 */
export function releaseNote(oscillator: OscillatorNode | undefined, release = state.values["release-time"]): void {
	const voice = oscillator && state.voiceLookup.get(oscillator);

	if (!voice || voice.destroyed || (voice.released && release > 0.04)) return;

	const now = audioContext.currentTime;
	const duration = clamp(release, 0.005, 3);
	const elapsed = Math.max(0, now - voice.start);
	const target = voice.percussive ? 0.0001 : voice.peak * voice.sustain;
	let level =
		elapsed < voice.attack
			? (voice.peak * elapsed) / voice.attack
			: voice.peak * (target / voice.peak) ** Math.min(1, (elapsed - voice.attack) / voice.decay);

	if (voice.releaseStart !== undefined && voice.releaseDuration && voice.releaseLevel !== undefined) {
		level = voice.releaseLevel * Math.max(0, 1 - (now - voice.releaseStart) / voice.releaseDuration);
	}

	if (typeof voice.gain.gain.cancelAndHoldAtTime === "function") {
		voice.gain.gain.cancelAndHoldAtTime(now);
	} else {
		voice.gain.gain.cancelScheduledValues(now);
		voice.gain.gain.setValueAtTime(level, now);
	}

	voice.released = true;
	voice.releaseStart = now;
	voice.releaseLevel = level;
	voice.releaseDuration = duration;
	voice.gain.gain.linearRampToValueAtTime(0, now + duration);

	for (const source of voice.sources) {
		try {
			source.stop(now + duration + 0.02);
		} catch {
			/* Source already ended. */
		}
	}

	clearTimeout(voice.cleanup);
	voice.cleanup = window.setTimeout(
		function disposeReleasedVoice() {
			destroyVoice(voice);
		},
		(duration + 0.06) * 1000,
	);
}

/**
 * Disconnects every source and releases note ownership.
 * @param voice The completed voice.
 */
export function destroyVoice(voice: SynthVoice): void {
	if (voice.destroyed) return;

	voice.destroyed = true;
	clearTimeout(voice.cleanup);
	voice.oscillator.onended = null;

	for (const source of voice.sources) {
		try {
			source.stop();
		} catch {
			/* Source already ended. */
		}
		source.disconnect();
	}

	for (const node of voice.nodes) node.disconnect();
	for (const [id, oscillator] of Object.entries(state.pressedNote)) if (oscillator === voice.oscillator) delete state.pressedNote[id];

	state.liveVoices.delete(voice);
}

/**
 * Moves the spring-loaded pitch wheel and all active oscillators.
 * @param amount The pitch bend in cents.
 */
export function setPitch(amount: number): void {
	state.pitch = clamp(amount, -200, 200);

	const input = getElement<HTMLInputElement>("#pitch");

	input.value = String(state.pitch);
	updateControl(input);

	if (audioContext)
		for (const voice of state.liveVoices)
			for (const target of voice.pitches) target.param.setTargetAtTime(target.base + state.pitch, audioContext.currentTime, 0.012);
}

/** Read-only access to the live graph for meters and note cancellation. */
export const audio = {
	get context(): AudioContext | undefined {
		return audioContext;
	},
	get analyser(): AnalyserNode | undefined {
		return analyser;
	},
};
