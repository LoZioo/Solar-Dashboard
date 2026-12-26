/*
 * The texts of the page and the chosen language.
 */

(function () {
	"use strict";

	var dashboard = window.Dashboard;

	if (!dashboard) {
		return;
	}

	var LANGUAGE_KEY = "language";

	var TEXTS = {
		en: {
			systemBar: "System bar",
			offline: "No connection",
			lastData: "data from",
			noToken: "Token missing: press refresh",
			solar: "Solar",
			load: "Consumption",
			grid: "Grid",
			battery: "Battery",
			refresh: "Refresh",
			noData: "No data",
			idle: "Idle",
			importing: "Importing",
			exporting: "Exporting",
			charging: "Charging",
			discharging: "Discharging",
			days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
			months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
		},
		it: {
			systemBar: "Barra di sistema",
			offline: "Nessuna connessione",
			lastData: "dati delle",
			noToken: "Manca il token: premi aggiorna",
			solar: "Solare",
			load: "Consumo",
			grid: "Rete",
			battery: "Batteria",
			refresh: "Aggiorna",
			noData: "Nessun dato",
			idle: "Inattiva",
			importing: "Prelievo",
			exporting: "Immissione",
			charging: "In carica",
			discharging: "In scarica",
			days: ["dom", "lun", "mar", "mer", "gio", "ven", "sab"],
			months: ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"]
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

		// The language of the device, until someone taps the flag.
		return /^it/i.test(window.navigator.language || "") ? "it" : "en";
	}

	function saveLanguage() {
		try {
			window.localStorage.setItem(LANGUAGE_KEY, language);
		} catch (error) {
			// The choice lasts until the page is reloaded.
		}
	}

	// The text of a key, or a list such as the days, in the chosen language.
	dashboard.text = function (key) {
		return TEXTS[language][key];
	};

	dashboard.language = function () {
		return language;
	};

	dashboard.switchLanguage = function () {
		language = language === "it" ? "en" : "it";
		saveLanguage();
	};
}());
