/*
 * The choices made in the settings, kept by the browser of each device.
 */

(function () {
	"use strict";

	var dashboard = window.Dashboard;

	if (!dashboard) {
		return;
	}

	var KEY = "settings";
	// The first value of each choice is the default one.
	var CHOICES = {
		theme: ["auto", "dawn", "morning", "day", "sunset", "dusk", "night"],
		vehicle: ["random", "car", "moto"],
		animations: ["all", "reduced", "none"],
		mascot: ["on", "off"],
		decorations: ["on", "off"],
		weather: ["on", "off"],
		// Seconds between two readings.
		poll: ["5", "10", "30", "60"]
	};

	var saved = load();

	function load() {
		try {
			return JSON.parse(window.localStorage.getItem(KEY)) || {};
		} catch (error) {
			return {};
		}
	}

	function get(key) {
		return CHOICES[key].indexOf(saved[key]) >= 0 ? saved[key] : CHOICES[key][0];
	}

	function set(key, value) {
		saved[key] = value;

		try {
			window.localStorage.setItem(KEY, JSON.stringify(saved));
		} catch (error) {
			// The choice lasts until the page is reloaded.
		}
	}

	dashboard.preferences = {
		choices: CHOICES,
		get: get,
		set: set,
		// Without animations: nothing moves on its own.
		still: function () {
			return get("animations") !== "all";
		},
		mascot: function () {
			return get("mascot") === "on" && get("animations") !== "none";
		}
	};

	// The styles turn off their animations from these classes.
	var page = document.querySelector("main");

	if (get("animations") !== "all") {
		page.className += " still";
	}
	if (get("weather") === "off") {
		page.className += " no-weather";
	}
}());
