/*
 * Solar Dashboard runs on ES5 and later.
 * Do not use newer syntax or APIs: let, const, arrow functions, template literals,
 * classes, Promise, fetch or WebSocket. One unsupported syntax stops the whole script.
 */

(function () {
	"use strict";

	// Placeholder readings until Home Assistant is connected.
	// gridW is positive when importing, batteryW is positive when discharging.
	// Open the page with ?demo=2, 3 or 4 to see the other examples.
	var DEMOS = {
		// Night: the battery feeds the house.
		"1": { solarW: 0, loadW: 340, gridW: -18, batteryW: 358, batteryPercent: 49 },
		// Sunny: the panels feed the house, the battery and the grid.
		"2": { solarW: 2600, loadW: 500, gridW: -900, batteryW: -1200, batteryPercent: 72 },
		// Cloudy: the battery and the grid help the panels.
		"3": { solarW: 600, loadW: 1400, gridW: 500, batteryW: 300, batteryPercent: 35 },
		// Full battery, idle.
		"4": { solarW: 900, loadW: 500, gridW: -400, batteryW: 0, batteryPercent: 100 }
	};

	var demo = /[?&]demo=([1234])/.exec(window.location.search);
	var SAMPLE_READINGS = DEMOS[demo ? demo[1] : "1"];

	// Provisional times of day, until they come from Home Assistant (sun.sun).
	var SUNRISE = 7 * 60 + 30;
	var SUNSET = 16 * 60 + 45;
	// Dawn and sunset last this long before and after those times, in minutes.
	var TWILIGHT = 45;
	// Minutes after sunrise at which the morning ends, and after sunset at which
	// the night starts.
	var MORNING = 210;
	var DUSK = 90;
	// Open the page with ?tema=<name> to force a theme.
	var THEMES = { alba: "dawn", mattina: "morning", giorno: "day", tramonto: "sunset", crepuscolo: "dusk", notte: "night" };

	var theme = "";

	var MISSING = "\u2014";

	// Pixels and milliseconds between two frames of the cable animation.
	var PULSE_STEP = 3;
	var PULSE_INTERVAL = 50;

	var travelled = 0;
	var LANGUAGE_KEY = "language";

	var TEXTS = {
		en: {
			systemBar: "System bar",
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
			systemBar: "Barra di sistema",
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

	// The sign of the watts gives the direction of the moving segments.
	// A warm flow is drawn in orange.
	function setFlow(id, watts, warm) {
		var active = hasValue(watts) && Math.round(watts) !== 0;
		var flow = byId(id);

		flow.style.display = active ? "block" : "none";
		flow.setAttribute("class", warm ? "flow warm" : "flow");
		flow.querySelector(".pulse").setAttribute("data-direction", watts < 0 ? "-1" : "1");
	}

	function movePulses() {
		var pulses = document.querySelectorAll(".pulse");
		var period;
		var direction;
		var i;

		travelled += PULSE_STEP;

		for (i = 0; i < pulses.length; i++) {
			period = Number(pulses[i].getAttribute("data-period"));
			direction = Number(pulses[i].getAttribute("data-direction"));
			pulses[i].setAttribute("stroke-dashoffset", -direction * (travelled % period));
		}
	}

	function showState(id, key) {
		var element = byId(id);
		// Badges keep their arrow: the text goes in a child element.
		var label = byId(id + "-text") || element;

		label.textContent = TEXTS[language][key];
		element.className = "state " + key;
	}

	// Horizontal connector ends stay at the same distance from the value text.
	// The other ends are fixed points of the scene.
	function layoutLinks() {
		var GAP = 8;
		var SOLAR_END = 324;
		var GRID_START = 610;
		var BATTERY_END = 304;

		function valueLeft(id) {
			var value = byId(id);

			return value.offsetParent.offsetLeft + value.offsetLeft;
		}

		function place(selector, left, right) {
			var link = document.querySelector(selector);

			link.style.left = left + "px";
			link.style.width = Math.max(0, right - left - 4) + "px";
		}

		place(".link-solar", valueLeft("solar-value") + byId("solar-value").offsetWidth + GAP, SOLAR_END);
		place(".link-grid", GRID_START, valueLeft("grid-value") - GAP);
		place(".link-battery", valueLeft("battery-value") + byId("battery-value").offsetWidth + GAP, BATTERY_END);
	}

	function currentTheme() {
		var forced = /[?&]tema=(alba|mattina|giorno|tramonto|crepuscolo|notte)/.exec(window.location.search);
		var now = new Date();
		var minutes = now.getHours() * 60 + now.getMinutes();

		if (forced) {
			return THEMES[forced[1]];
		}

		if (Math.abs(minutes - SUNRISE) <= TWILIGHT) {
			return "dawn";
		}

		if (Math.abs(minutes - SUNSET) <= TWILIGHT) {
			return "sunset";
		}

		if (minutes > SUNRISE && minutes < SUNSET) {
			return minutes < SUNRISE + MORNING ? "morning" : "day";
		}

		return minutes > SUNSET && minutes <= SUNSET + DUSK ? "dusk" : "night";
	}

	function applyTheme() {
		var next = currentTheme();
		// Dusk is dark enough to share the house, the icons and the texts of the night.
		var dark = next === "night" || next === "dusk";
		var icons = ["solar", "load", "grid", "navbar"];
		var i;

		if (next === theme) {
			return;
		}

		theme = next;
		document.body.className = "theme-" + theme + (theme === "dusk" ? " theme-night" : "");
		byId("background").src = "images/background" + (theme === "day" ? "" : "-" + theme) + ".svg";
		byId("house").src = "images/house" + (dark ? "-night" : "") + ".svg";
		// Except by day, the sun or the moon is part of the background.
		byId("sun").style.display = theme === "day" ? "block" : "none";

		for (i = 0; i < icons.length; i++) {
			byId("icon-" + icons[i]).src = "images/icon-" + icons[i] + (dark ? "-night" : "") + ".svg";
		}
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
		setFlow("load-flow", readings.loadW, readings.solarW < readings.loadW);
		// The grid path goes from the inverter to the pole, which is exporting.
		setFlow("grid-flow", -readings.gridW, readings.gridW > 0);
		setFlow("battery-flow", readings.batteryW, readings.batteryW > 0);
		layoutLinks();
	}

	function translate() {
		var elements = document.querySelectorAll("[data-text]");
		var i;

		for (i = 0; i < elements.length; i++) {
			elements[i].textContent = TEXTS[language][elements[i].getAttribute("data-text")];
		}

		// The flag shows the current language; the label names the one it switches to.
		byId("language-flag").src = language === "it" ? "images/flag-it.svg" : "images/flag-gb.svg";
		byId("language-button").setAttribute("aria-label", language === "it" ? "English" : "Italiano");

		// The status badge is commented out in the page for now.
		if (byId("status-text")) {
			byId("status-text").textContent = TEXTS[language].sample;
		}

		byId("navbar-button").setAttribute("aria-label", TEXTS[language].systemBar);
		document.documentElement.lang = language;
		render(SAMPLE_READINGS);
	}

	byId("language-button").addEventListener("click", function () {
		language = language === "it" ? "en" : "it";
		saveLanguage();
		translate();
	}, false);

	// The browser cannot control the system bar: tools/navbar-hider/navbar-hider.sh reads these
	// messages on the tablet. Without the bar the page is the full 480 px high.
	byId("navbar-button").addEventListener("click", function () {
		console.log(window.innerHeight >= 460 ? "NAV_BAR_SHOW" : "NAV_BAR_HIDE");
	}, false);

	byId("refresh-button").addEventListener("click", function () {
		window.location.reload(true);
	}, false);

	applyTheme();
	translate();
	window.setInterval(applyTheme, 60000);
	window.setInterval(movePulses, PULSE_INTERVAL);
}());
