/*
 * Sample readings, to look at the dashboard without Home Assistant.
 */

(function () {
	"use strict";

	var dashboard = window.Dashboard;

	if (!dashboard) {
		return;
	}

	// gridW is positive when importing, batteryW is positive when discharging.
	// Open the page with ?demo=1, 2, 3 or 4 to see examples without Home Assistant.
	var DEMOS = {
		// Night: the battery feeds the house.
		"1": { solarW: 0, loadW: 340, gridW: -18, batteryW: 358, batteryPercent: 49, weather: { condition: "partlycloudy", temperature: 10 } },
		// Sunny: the panels feed the house, the battery and the grid.
		"2": { solarW: 2600, loadW: 500, gridW: -900, batteryW: -1200, batteryPercent: 72, weather: { condition: "sunny", temperature: 14 } },
		// Cloudy: the battery and the grid help the panels.
		"3": { solarW: 600, loadW: 1400, gridW: 500, batteryW: 300, batteryPercent: 35, weather: { condition: "rainy", temperature: 8 } },
		// Full battery, idle.
		"4": { solarW: 900, loadW: 500, gridW: -400, batteryW: 0, batteryPercent: 100, weather: { condition: "cloudy", temperature: 6 } }
	};

	var demo = /[?&]demo=([1234])/.exec(window.location.search);
	var readings = demo ? DEMOS[demo[1]] : {};

	dashboard.demo = demo ? readings : null;
}());
