import { defineConfig } from "@playwright/test";

const deployedURL = process.env.SYNTH_BASE_URL;

export default defineConfig({
	testDir: "./tests",
	fullyParallel: true,
	use: {
		baseURL: deployedURL || "http://127.0.0.1:3000",
		viewport: { width: 1440, height: 1000 },
		colorScheme: "dark",
		trace: "retain-on-failure",
	},
	webServer: deployedURL
		? undefined
		: {
				command: "npm run build && npm run preview -- --host 127.0.0.1 --strictPort",
				url: "http://127.0.0.1:3000",
				reuseExistingServer: false,
			},
});
