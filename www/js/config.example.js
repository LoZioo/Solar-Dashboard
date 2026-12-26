/*
 * Copy this file to config.js and fill it in. Git ignores config.js.
 * Do not write the Home Assistant token here: anyone who opens the page can read this file.
 * The dashboard asks for it on each device and keeps it in the browser.
 * The dashboard runs on an old browser: use ES5 syntax only.
 */
// Settings for the Home Assistant connection.
window.DASHBOARD_CONFIG = {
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
};
