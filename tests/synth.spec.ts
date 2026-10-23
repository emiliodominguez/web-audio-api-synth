import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/**
 * Changes a native range input as a user gesture would.
 * @param input The range input.
 * @param value The new control value.
 */
async function setRange(input: Locator, value: number): Promise<void> {
	await input.evaluate(function changeRange(element, nextValue) {
		(element as HTMLInputElement).value = String(nextValue);
		element.dispatchEvent(new Event("input", { bubbles: true }));
	}, value);
}

/**
 * Opens the instrument and reports uncaught browser errors through the test.
 * @param page The browser page.
 * @returns The collected errors.
 */
async function openSynth(page: Page): Promise<string[]> {
	const errors: string[] = [];
	page.on("pageerror", function captureError(error) {
		errors.push(error.message);
	});
	await page.goto("./");
	await expect(page.locator("#screen-name")).toHaveText("Studio piano");
	return errors;
}

test("renders the scoped keyboard and plays all six sound engines", async function playPresets({ page }) {
	const errors = await openSynth(page);
	await expect(page.locator("#keyboard-keys button")).toHaveCount(49);
	await expect(page.locator("#keyboard-controls > fieldset")).toHaveCount(4);
	await expect(page.locator('[class*="undefined"]')).toHaveCount(0);
	await expect(page.locator("#keyboard-keys")).toHaveCSS("position", "relative");
	await expect(page.locator("#screen-volume")).toHaveText("VOL 65%");

	for (const name of ["Studio piano", "Tine keys", "Cumbia lead", "Reed organ", "Velvet pad", "Init synth"]) {
		await page.getByRole("button", { name: new RegExp(name) }).click();
		await page.keyboard.down("a");
		await page.keyboard.down("d");
		await expect(page.locator('#keyboard-keys [aria-pressed="true"]')).toHaveCount(2);
		await expect(page.locator("#screen-voices")).toHaveText("2 voices");
		await expect(page.locator("#audio-status")).toHaveText("Ready to play");
		await expect
			.poll(async function outputLevel() {
				return page.locator("#output-level").evaluate(function readLevel(element) {
					return Number((element as HTMLElement).style.transform.match(/scaleX\(([^)]+)\)/)?.[1] || 0);
				});
			})
			.toBeGreaterThan(0);
		await page.keyboard.up("a");
		await page.keyboard.up("d");
		await expect(page.locator('#keyboard-keys [aria-pressed="true"]')).toHaveCount(0);
		await page.keyboard.press("Escape");
		await expect(page.locator("#screen-voices")).toHaveText("0 voices");
	}
	await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
	expect(errors).toEqual([]);
});

test("sustain retains released notes and cancellation releases every owner", async function sustainAndCancel({ page }) {
	const errors = await openSynth(page);
	await page.getByRole("button", { name: /Init synth/ }).click();
	await page.locator("#keyboard-keys").focus();
	await page.keyboard.down("Space");
	await page.keyboard.down("a");
	await page.keyboard.up("a");
	await expect(page.locator("#sustain-button")).toHaveAttribute("aria-pressed", "true");
	await expect(page.locator("#screen-voices")).toHaveText("1 voice");
	await page.keyboard.up("Space");
	await expect(page.locator("#screen-voices")).toHaveText("0 voices");

	const key = page.getByRole("button", { name: "C4", exact: true });
	const box = await key.boundingBox();
	if (!box) throw new Error("C4 is not visible");
	await page.mouse.move(box.x + box.width / 2, box.y + box.height - 20);
	await page.mouse.down();
	await page.keyboard.down("a");
	await expect(page.locator("#screen-voices")).toHaveText("2 voices");
	await page.keyboard.up("a");
	await expect(key).toHaveAttribute("aria-pressed", "true");
	await page.locator("#keyboard-keys").dispatchEvent("pointercancel", { pointerId: 1 });
	await page.mouse.up();
	await expect(key).toHaveAttribute("aria-pressed", "false");
	await expect(page.locator("#screen-voices")).toHaveText("0 voices");

	await page.keyboard.down("a");
	await page.evaluate(function loseFocus() {
		window.dispatchEvent(new Event("blur"));
	});
	await page.keyboard.up("a");
	await expect(page.locator("#screen-voices")).toHaveText("0 voices");
	expect(errors).toEqual([]);
});

test("presets preserve master volume and patch edits survive reload", async function savePatch({ page }) {
	const errors = await openSynth(page);
	await setRange(page.locator("#volume"), 0.42);
	await page.getByRole("button", { name: /Tine keys/ }).click();
	await expect(page.locator("#volume")).toHaveValue("0.42");
	await setRange(page.locator("#filter-amount"), 4321);
	await page.locator("#filter").selectOption("highpass");
	await page.locator("#square").check();
	await page.getByRole("button", { name: "Raise computer keyboard octave" }).click();
	await expect(page.locator("#patch-status")).toHaveText("Tine keys · edited");
	await expect
		.poll(async function savedPatch() {
			return page.evaluate(function readSave() {
				return JSON.parse(localStorage.getItem("js-synth-patch-v2") || "null")?.values["filter-amount"];
			});
		})
		.toBe(4321);
	await page.reload();
	await expect(page.locator("#filter-amount")).toHaveValue("4321");
	await expect(page.locator("#filter")).toHaveValue("highpass");
	await expect(page.locator("#square")).toBeChecked();
	await expect(page.locator("#octave-value")).toHaveText("C5");
	await expect(page.locator("#volume")).toHaveValue("0.42");
	await page.locator("#filter-amount").dblclick();
	await expect(page.locator("#filter-amount")).toHaveValue("6500");
	expect(errors).toEqual([]);
});

test("invalid saved settings fall back safely and valid numbers are clamped", async function validatePatch({ page }) {
	await page.addInitScript(function corruptSave() {
		localStorage.setItem("js-synth-patch-v2", "broken json");
	});
	const errors = await openSynth(page);
	await expect(page.locator("#volume")).toHaveValue("0.65");
	await page.evaluate(function saveInvalidValues() {
		localStorage.setItem(
			"js-synth-patch-v2",
			JSON.stringify({ values: { volume: 8, "filter-amount": -1 }, selectedPreset: 99, keyboardOctave: 1 }),
		);
	});
	// The init script deliberately owns only the first page; a new page can read the patched storage.
	const restored = await page.context().newPage();
	await restored.goto("./");
	await expect(restored.locator("#volume")).toHaveValue("1");
	await expect(restored.locator("#filter-amount")).toHaveValue("80");
	await expect(restored.locator("#screen-name")).toHaveText("Init synth");
	await expect(restored.locator("#octave-value")).toHaveText("C3");
	await restored.close();
	expect(errors).toEqual([]);
});

test("MIDI is opt-in and handles velocity-zero note-offs and disconnection", async function midiInput({ page }) {
	await page.addInitScript(function mockMidi() {
		const input = { id: "test-device", state: "connected", onmidimessage: null as ((event: { data: Uint8Array }) => void) | null };
		const access = { inputs: new Map([[input.id, input]]), onstatechange: null as (() => void) | null };
		Object.assign(window, { midiTest: { input, access, requests: 0 } });
		Object.defineProperty(navigator, "requestMIDIAccess", {
			value: async function requestMidi() {
				(window as unknown as { midiTest: { requests: number } }).midiTest.requests++;
				return access;
			},
		});
	});
	const errors = await openSynth(page);
	await expect(page.locator("#screen-midi-access")).toHaveText("MIDI off");
	expect(
		await page.evaluate(function requestCount() {
			return (window as unknown as { midiTest: { requests: number } }).midiTest.requests;
		}),
	).toBe(0);
	await page.getByRole("button", { name: "Connect MIDI" }).click();
	await expect(page.locator("#screen-midi-access")).toHaveText("MIDI 1");
	await page.evaluate(function sendNote() {
		const mock = (window as unknown as { midiTest: { input: { onmidimessage: (event: { data: Uint8Array }) => void } } }).midiTest;
		mock.input.onmidimessage({ data: new Uint8Array([0x92, 60, 100]) });
	});
	await expect(page.getByRole("button", { name: "C4", exact: true })).toHaveAttribute("aria-pressed", "true");
	await page.evaluate(function sendNoteOff() {
		const mock = (window as unknown as { midiTest: { input: { onmidimessage: (event: { data: Uint8Array }) => void } } }).midiTest;
		mock.input.onmidimessage({ data: new Uint8Array([0x92, 60, 0]) });
	});
	await expect(page.locator("#screen-voices")).toHaveText("0 voices");
	await page.evaluate(function disconnectDevice() {
		const mock = (
			window as unknown as {
				midiTest: { input: { state: string; onmidimessage: (event: { data: Uint8Array }) => void }; access: { onstatechange: () => void } };
			}
		).midiTest;
		mock.input.onmidimessage({ data: new Uint8Array([0x92, 64, 100]) });
		mock.input.state = "disconnected";
		mock.access.onstatechange();
	});
	await expect(page.locator("#screen-midi-access")).toHaveText("MIDI waiting");
	await expect(page.locator("#screen-voices")).toHaveText("0 voices");
	await expect(page.locator('#keyboard-keys [aria-pressed="true"]')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test("mobile controls expand, the keybed scrolls, and theme preferences persist", async function mobileLayout({ page }) {
	await page.setViewportSize({ width: 390, height: 844 });
	const errors = await openSynth(page);
	await expect(page.locator("#keyboard-controls > fieldset").first()).toBeHidden();
	await page.getByRole("button", { name: "Sound controls" }).click();
	await expect(page.locator("#keyboard-controls > fieldset").first()).toBeVisible();
	await expect(page.locator("#controls-toggle")).toHaveAttribute("aria-expanded", "true");
	await expect(page.getByRole("button", { name: "Show higher notes" })).toBeVisible();
	await page.getByRole("button", { name: "Show higher notes" }).click();
	await expect
		.poll(async function scrollPosition() {
			return page.locator("#keyboard-keys").evaluate(function keyScroll(element) {
				return element.parentElement!.scrollLeft;
			});
		})
		.toBeGreaterThan(0);
	await page.getByRole("button", { name: "Switch to light theme" }).click();
	await page.reload();
	await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
	expect(
		await page.evaluate(function pageOverflows() {
			return document.documentElement.scrollWidth > window.innerWidth;
		}),
	).toBe(false);
	await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
	expect(errors).toEqual([]);
});
