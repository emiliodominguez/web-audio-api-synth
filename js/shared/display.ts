import { screenData, screenDataItems } from "../constants/html-elements";

/**
 * Updates one data item in the hardware display.
 * @param id The screen item ID.
 * @param value The display value.
 */
export function updateScreen(id: keyof typeof screenDataItems, value: string | number): void {
	const item = screenDataItems[id];
	let element = screenData.querySelector<HTMLLIElement>(`#${item.id}`);

	if (!element) {
		element = document.createElement("li");
		element.id = item.id;
		screenData.append(element);
	}

	element.textContent = String(value);
}
