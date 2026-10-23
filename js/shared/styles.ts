import styles from "../../scss/main.module.scss";

export { styles };

/** Applies scoped SCSS class names to the static instrument markup. */
export function applyDocumentStyles(): void {
	for (const element of document.querySelectorAll<HTMLElement>("[class]")) {
		for (const name of [...element.classList]) {
			if (styles[name]) element.classList.replace(name, styles[name]);
		}
	}
}
