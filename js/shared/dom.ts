/**
 * Finds an element required by the instrument.
 * @param selector The element selector.
 * @returns The matching element.
 */
export function getElement<T extends HTMLElement>(selector: string): T {
	const element = document.querySelector<T>(selector);

	if (!element) throw new Error(`Missing synth element: ${selector}`);

	return element;
}
