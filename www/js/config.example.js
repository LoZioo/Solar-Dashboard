/*
 * Copy this file to config.js and fill it in. Git ignores config.js.
 * Do not write the Home Assistant token here: anyone who opens the page can read this file.
 * The dashboard asks for it on each device and keeps it in the browser.
 * The dashboard runs on an old browser: use ES5 syntax only.
 */
window.DASHBOARD_CONFIG = {
	// Settings for the Home Assistant connection.
	api: {
		// Leave empty when Home Assistant serves the dashboard.
		url: "http://homeassistant.local:8123",

		// Seconds between two readings. Old tablets need 5 or more.
		pollSeconds: 5,
		entities: {
			solarPower: "sensor.inverter_pv_power",
			gridPower: "sensor.inverter_grid_power",
			batteryPower: "sensor.inverter_battery_power",
			batteryLevel: "sensor.inverter_battery_level",

			// Optional: when empty, it is computed from the other powers.
			loadPower: "",

			// Optional.
			weather: "weather.forecast_home"
		},

		// Meaning of a positive value: "import" or "export" for the grid,
		// "discharge" or "charge" for the battery.
		gridPositive: "import",
		batteryPositive: "discharge"
	},

	dashboard: {
		// Language of a tablet where nobody has tapped the flag yet: "en" or "it".
		language: "en",

		// Theme of the page when it opens: "auto", "dawn", "morning", "day", "sunset",
		// "dusk" or "night". "auto" follows the time of day.
		theme: "auto",

		// true: the theme changes by itself during the day, also after a theme was
		// chosen with the arrows. false: it only changes with the arrows.
		autoTheme: true,

		// The strolling mascot and the waving flag. false saves some processor time.
		mascot: true,

		// Moving clouds, birds, rain, snow and so on. false saves some processor time.
		sceneEffects: true,

		// Decorations for Christmas, Halloween and other holidays.
		holidays: true
	}
};
