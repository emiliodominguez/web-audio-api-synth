import { getElement } from "./dom";

const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

let explicitTheme: "dark" | "light" | null = null;

/** Applies the preferred theme, following the system until manually changed. */
function applyTheme(): void {
	const theme = explicitTheme || (systemTheme.matches ? "dark" : "light");
	const button = getElement<HTMLButtonElement>("#theme-button");

	document.documentElement.dataset.theme = theme;
	button.textContent = theme === "dark" ? "☼" : "☾";
	button.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} theme`);
	button.title = `Switch theme (double-click to follow system)`;
}

/** Binds theme preferences. */
export function setTheme(): void {
	try {
		const saved = localStorage.getItem("js-synth-theme");

		if (saved === "light" || saved === "dark") explicitTheme = saved;
	} catch {
		/* Use the system appearance. */
	}

	getElement("#theme-button").addEventListener("click", function switchTheme() {
		explicitTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
		applyTheme();

		try {
			localStorage.setItem("js-synth-theme", explicitTheme);
		} catch {
			/* Session-only appearance. */
		}
	});

	getElement("#theme-button").addEventListener("dblclick", function followSystem() {
		explicitTheme = null;
		applyTheme();

		try {
			localStorage.removeItem("js-synth-theme");
		} catch {
			/* Session-only appearance. */
		}
	});

	systemTheme.addEventListener("change", applyTheme);
	applyTheme();
}
