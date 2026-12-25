/*
 * Solar Dashboard runs on ES5 and later.
 * Do not use newer syntax or APIs: let, const, arrow functions, template literals,
 * classes, Promise, fetch or WebSocket. One unsupported syntax stops the whole script.
 */

(function () {
	"use strict";

	// Placeholder readings until Home Assistant is connected.
	// gridW is positive when importing, batteryW is positive when discharging.
	var SAMPLE_READINGS = {
		solarW: 0,
		loadW: 340,
		gridW: -18,
		batteryW: 358,
		batteryPercent: 49
	};

	var MISSING = "\u2014";
	var LANGUAGE_KEY = "language";

	var TEXTS = {
		en: {
			solar: "Solar",
			load: "Consumption",
			grid: "Grid",
			battery: "Battery",
			refresh: "Refresh",
			sample: "Sample data",
			noData: "No data",
			idle: "Idle",
			importing: "Importing",
			exporting: "Exporting",
			charging: "Charging",
			discharging: "Discharging"
		},
		it: {
			solar: "Solare",
			load: "Consumo",
			grid: "Rete",
			battery: "Batteria",
			refresh: "Aggiorna",
			sample: "Dati di esempio",
			noData: "Nessun dato",
			idle: "Inattiva",
			importing: "Prelievo",
			exporting: "Immissione",
			charging: "In carica",
			discharging: "In scarica"
		}
	};

	var language = loadLanguage();

	function loadLanguage() {
		var saved = null;

		try {
			saved = window.localStorage.getItem(LANGUAGE_KEY);
		} catch (error) {
			saved = null;
		}

		if (saved === "it" || saved === "en") {
			return saved;
		}

		return "it";
	}

	function saveLanguage() {
		try {
			window.localStorage.setItem(LANGUAGE_KEY, language);
		} catch (error) {
			// The choice lasts until the page is reloaded.
		}
	}

	function byId(id) {
		return document.getElementById(id);
	}

	function hasValue(value) {
		return typeof value === "number" && isFinite(value);
	}

	function formatPower(watts) {
		return hasValue(watts) ? Math.abs(Math.round(watts)) + " W" : MISSING;
	}

	function describeFlow(watts, positive, negative) {
		if (!hasValue(watts)) {
			return "noData";
		}

		if (Math.round(watts) === 0) {
			return "idle";
		}

		return watts > 0 ? positive : negative;
	}

	function setFlow(id, watts) {
		var active = hasValue(watts) && Math.round(watts) !== 0;

		byId(id).style.display = active ? "block" : "none";
	}

	function showState(id, key) {
		var element = byId(id);

		element.textContent = TEXTS[language][key];
		element.className = "state " + key;
	}

	function render(readings) {
		var percent = readings.batteryPercent;

		byId("solar-value").textContent = formatPower(readings.solarW);
		byId("load-value").textContent = formatPower(readings.loadW);
		byId("grid-value").textContent = formatPower(readings.gridW);
		byId("battery-value").textContent = formatPower(readings.batteryW);

		showState("grid-state", describeFlow(readings.gridW, "importing", "exporting"));
		showState("battery-state", describeFlow(readings.batteryW, "discharging", "charging"));

		byId("battery-level").textContent = hasValue(percent) ? Math.round(percent) : MISSING;
		byId("battery-fill").style.width = (hasValue(percent) ? Math.max(0, Math.min(100, percent)) : 0) + "%";

		setFlow("solar-flow", readings.solarW);
		setFlow("load-flow", readings.loadW);
		setFlow("grid-flow", readings.gridW);
		setFlow("battery-flow", readings.batteryW);
	}

	function translate() {
		var elements = document.querySelectorAll("[data-text]");
		var i;

		for (i = 0; i < elements.length; i++) {
			elements[i].textContent = TEXTS[language][elements[i].getAttribute("data-text")];
		}

		// The button shows the language it switches to.
		byId("language-flag").src = language === "it" ? "images/flag-gb.svg" : "images/flag-it.svg";
		byId("language-button").setAttribute("aria-label", language === "it" ? "English" : "Italiano");
		byId("status-text").textContent = TEXTS[language].sample;
		document.documentElement.lang = language;
		render(SAMPLE_READINGS);
	}

	byId("language-button").addEventListener("click", function () {
		language = language === "it" ? "en" : "it";
		saveLanguage();
		translate();
	}, false);

	byId("refresh-button").addEventListener("click", function () {
		window.location.reload(true);
	}, false);

	translate();
}());
