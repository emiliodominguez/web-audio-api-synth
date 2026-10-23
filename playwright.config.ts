import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: "./tests",
	fullyParallel: true,
	use: {
		baseURL: "http://127.0.0.1:3000",
		viewport: { width: 1440, height: 1000 },
		colorScheme: "dark",
		trace: "retain-on-failure",
	},
	webServer: {
		command: "npm run build && npm run preview -- --host 127.0.0.1 --strictPort",
		url: "http://127.0.0.1:3000",
		reuseExistingServer: false,
	},
});
