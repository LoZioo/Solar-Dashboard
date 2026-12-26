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
			settings: "Settings",
			language: "Language",
			theme: "Theme",
			vehicle: "Vehicle",
			random: "Random",
			car: "Car",
			moto: "Motorcycle",
			animations: "Animations",
			all: "All",
			reduced: "Reduced",
			none: "None",
			mascot: "Mascot",
			decorations: "Holiday decorations",
			weather: "Animated weather",
			yes: "Yes",
			no: "No",
			poll: "Read every",
			change: "Change",
			batterySensor: "Battery entity",
			batteryLevel: "Tablet battery",
			entityMissing: "Entity not found",
			askSensor: "Entity with the battery level of this tablet:",
			wrongSensor: "Use a sensor or input_number entity, such as input_number.tablet_battery.",
			remove: "Delete",
			lastReading: "Last reading",
			madeBy: "Made by",
			unofficial: "This is an unofficial project, not affiliated with or endorsed by Anthropic. Claude and the Claude Code mascot, Clawd, belong to Anthropic, and the license of the project does not cover them.",
			pageDate: "Dashboard version",
			onClose: "Changes apply when you close.",
			askToken: "Paste your Home Assistant long-lived access token:",
			refusedToken: "Home Assistant refused the token. Paste a valid one:",
			confirmToken: "Delete the token from this device?",
			tabs: ["Look", "Animations", "Connection", "Tablet", "Info"],
			themes: ["Automatic", "Dawn", "Morning", "Day", "Sunset", "Dusk", "Night"],
			close: "Close",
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
			settings: "Impostazioni",
			language: "Lingua",
			theme: "Tema",
			vehicle: "Veicolo",
			random: "A caso",
			car: "Auto",
			moto: "Moto",
			animations: "Animazioni",
			all: "Tutte",
			reduced: "Ridotte",
			none: "Nessuna",
			mascot: "Mascotte",
			decorations: "Addobbi delle feste",
			weather: "Meteo animato",
			yes: "Sì",
			no: "No",
			poll: "Lettura ogni",
			change: "Cambia",
			batterySensor: "Entit\u00e0 batteria",
			batteryLevel: "Batteria del tablet",
			entityMissing: "Entit\u00e0 non trovata",
			askSensor: "Entit\u00e0 con la percentuale di batteria di questo tablet:",
			wrongSensor: "Usa un'entit\u00e0 sensor o input_number, per esempio input_number.tablet_battery.",
			remove: "Cancella",
			lastReading: "Ultima lettura",
			madeBy: "Creata da",
			unofficial: "Progetto non ufficiale, non affiliato ad Anthropic n\u00e9 approvato da Anthropic. Claude e la mascotte di Claude Code, Clawd, appartengono ad Anthropic e la licenza del progetto non li copre.",
			pageDate: "Versione della dashboard",
			onClose: "Le modifiche si applicano alla chiusura.",
			askToken: "Incolla il token di accesso di lunga durata di Home Assistant:",
			refusedToken: "Home Assistant ha rifiutato il token. Incollane uno valido:",
			confirmToken: "Cancellare il token da questo dispositivo?",
			tabs: ["Aspetto", "Animazioni", "Connessione", "Tablet", "Info"],
			themes: ["Automatico", "Alba", "Mattina", "Giorno", "Tramonto", "Crepuscolo", "Notte"],
			close: "Chiudi",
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

	dashboard.setLanguage = function (name) {
		language = name === "it" ? "it" : "en";
		saveLanguage();
	};

	dashboard.switchLanguage = function () {
		dashboard.setLanguage(language === "it" ? "en" : "it");
	};
}());
