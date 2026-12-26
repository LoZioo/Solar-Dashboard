/*
 * Solar Dashboard runs on ES5 and later.
 * Do not use newer syntax or APIs: let, const, arrow functions, template literals,
 * classes, Promise, fetch or WebSocket. One unsupported syntax stops the whole script.
 */

(function () {
	"use strict";

	// Set by config.js. Without it the dashboard does not start.
	var config = window.DASHBOARD_CONFIG;

	if (!config) {
		window.alert("Configuration not found or not valid. Copy config.example.js to config.js, " +
			"fill it in, then press OK to reload the page.");
		window.location.reload(true);
		return;
	}

	var settings = config.dashboard || {};
	var api = config.api || {};
	var entities = api.entities || {};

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

	// The token is typed once on each device and kept by its browser, never in a file.
	var TOKEN_KEY = "ha-token";
	var POLL_INTERVAL_MS = (api.pollSeconds > 0 ? api.pollSeconds : 5) * 1000;
	var REQUEST_TIMEOUT_MS = 10000;
	// Charge percentages at which the battery turns yellow and red.
	var BATTERY_LOW = 20;
	var BATTERY_EMPTY = 10;
	// At this temperature or below, rain and clouds turn into snow. At Christmas
	// time rain is always snow.
	var SNOW_BELOW = 2;
	// Smaller powers are sensor noise: nothing flows.
	var MIN_FLOW_W = 25;

	var token = "";
	// What the sky looks like, from the weather condition.
	var sky = "";
	// "" while all is well, otherwise the key of the text to show.
	var problem = "";
	var lastReading = "";
	// Temporary, to look at the icons: ?weather=<condition>.
	var forcedWeather = /[?&]weather=([a-z-]+)/.exec(window.location.search);
	// Weather states of Home Assistant, each with its icon.
	var WEATHER_ICONS = ["sunny", "clear-night", "partlycloudy", "cloudy", "fog", "rainy", "pouring", "snowy",
		"snowy-rainy", "hail", "lightning", "lightning-rainy", "windy", "windy-variant", "exceptional"];

	// Sunrise and sunset are computed from the date and the time zone of the device.
	// The time zone gives an approximate longitude. Latitude is central Italy.
	var LATITUDE = 42;
	// Dawn and sunset last this long before and after those times, in minutes.
	var TWILIGHT = 45;
	// Minutes after sunrise at which the morning ends, and after sunset at which
	// the night starts.
	var MORNING = 210;
	var DUSK = 90;
	// In the order the arrows go through them.
	var THEMES = ["dawn", "morning", "day", "sunset", "dusk", "night"];
	// Theme of a page opened without ?theme=<name>. "auto" follows the time of day.
	var DEFAULT_THEME = THEMES.indexOf(settings.theme) >= 0 ? settings.theme : "auto";
	// When false the theme only changes with the arrows.
	var AUTO_THEME = settings.autoTheme !== false;

	var theme = "";
	var chosenTheme = readTheme();
	// Time slot in which a forced theme was chosen: it lasts until the next one.
	var chosenSlot = "";

	var MISSING = "\u2014";
	var shownMinute = -1;

	// Speed of the moving segments, and distance between one and the next, in pixels.
	var SPEED = 30;
	var SPACING = 50;
	var SEGMENT = 12;
	var START_DELAY = 1500;
	// Length of cable over which a segment appears and disappears.
	var FADE = 12;
	var timers = {};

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

		return settings.language === "it" ? "it" : "en";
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

	// Writing the same value again still makes the tablet draw again.
	function setText(id, text) {
		var element = byId(id);

		if (element.textContent !== String(text)) {
			element.textContent = text;
		}
	}

	function setAttribute(element, name, value) {
		if (element.getAttribute(name) !== String(value)) {
			element.setAttribute(name, value);
		}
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

		if (Math.abs(watts) < MIN_FLOW_W) {
			return "idle";
		}

		return watts > 0 ? positive : negative;
	}

	// Keyframes that move a segment along a cable, following its curves. The segment
	// starts at the given fraction of the way: the tablet does not respect
	// animation delays well enough to keep the segments evenly spaced.
	function buildKeyframes(name, path, from, to, offsetX, offsetY, phase) {
		var length = path.getTotalLength();
		var steps = Math.ceil(Math.abs(to - from) / 4);
		var rules = "";
		var angle = null;
		// A short cable clips a segment that travels further than the cable is long.
		var clipped = Math.abs(to - from) > length;
		var fade = clipped ? Math.min(FADE, length / 2) : FADE;
		var i;

		// Positions before the start and after the end continue in a straight line.
		function point(distance) {
			var inside = Math.max(0, Math.min(length, distance));
			var found = path.getPointAtLength(inside);
			var next;

			if (inside === distance) {
				return { x: found.x, y: found.y };
			}

			next = path.getPointAtLength(inside === 0 ? 1 : length - 1);

			return {
				x: found.x + (found.x - next.x) * Math.abs(distance - inside),
				y: found.y + (found.y - next.y) * Math.abs(distance - inside)
			};
		}

		// One keyframe at a moment of the cycle (0 to 1), at a fraction of the way.
		function frame(moment, way) {
			var distance = from + (to - from) * way;
			var here = point(distance);
			var before = point(distance - 1);
			var after = point(distance + 1);
			var turn = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI;

			// Distance from the nearer end of the way, where the segment is invisible.
			var edge = clipped ? Math.min(distance, length - distance) :
				Math.min(Math.abs(distance - from), Math.abs(to - distance));

			// Keep turning the short way between one frame and the next.
			if (angle !== null) {
				turn -= 360 * Math.round((turn - angle) / 360);
			}
			angle = turn;

			rules += (100 * moment).toFixed(3) + "% { -webkit-transform: translate3d(" +
				(here.x - offsetX).toFixed(1) + "px, " + (here.y - offsetY).toFixed(1) + "px, 0) rotate(" +
				angle.toFixed(1) + "deg); opacity: " + Math.max(0, Math.min(1, edge / fade)).toFixed(2) + "; }\n";
		}

		// The segment reaches the end of the cable at this moment and starts again.
		var wrap = 1 - phase;
		var wrapped = false;

		for (i = 0; i <= steps; i++) {
			var moment = i / steps;

			if (!wrapped && phase > 0 && moment >= wrap) {
				frame(wrap, 1);
				frame(wrap + 0.0001, 0);
				wrapped = true;
			}
			if (!wrapped) {
				frame(moment, moment + phase);
			} else if (moment > wrap + 0.0001) {
				frame(moment, moment - wrap);
			}
		}

		return "@-webkit-keyframes " + name + " {\n" + rules + "}\n";
	}

	// Create the segments of a cable, moving forwards or backwards.
	function buildSegments(id, direction) {
		var path = byId(id).querySelector(".track");
		var box = byId(id + "-segments");
		var length = path.getTotalLength();
		var short = length < SPACING / 2;
		var size = short ? Math.min(SEGMENT, length / 2) : SEGMENT;
		// A short cable lets one segment in and out of a clipping box.
		var from = short ? -size / 2 : size / 2;
		var to = short ? from + SPACING : length - size / 2;
		var count = short ? 1 : Math.max(1, Math.round((to - from) / SPACING));
		var duration = (to - from) / SPEED;
		var name = id + (direction < 0 ? "-back" : "-forward");
		var offsetX = 0;
		var offsetY = 0;
		var rules = "";
		var segment;
		var i;

		box.innerHTML = "";
		box.className = short ? "clip" : "";

		if (short) {
			// Only vertical cables are this short.
			offsetX = path.getPointAtLength(0).x - 2;
			offsetY = Math.min(path.getPointAtLength(0).y, path.getPointAtLength(length).y);
			box.style.left = offsetX + "px";
			box.style.top = offsetY + "px";
			box.style.height = length + "px";
		}

		for (i = 0; i < count; i++) {
			rules += direction < 0 ?
				buildKeyframes(name + i, path, to, from, offsetX, offsetY, i / count) :
				buildKeyframes(name + i, path, from, to, offsetX, offsetY, i / count);

			segment = document.createElement("span");
			segment.className = "segment";
			segment.style.width = size + "px";
			segment.style.marginLeft = -size / 2 + "px";
			segment.style.display = "none";
			box.appendChild(segment);
		}
		byId(id + "-keyframes").textContent = rules;

		// The tablet gets the segments out of step if they start while it is still busy
		// loading the page.
		window.clearTimeout(timers[id]);
		timers[id] = window.setTimeout(function () {
			var list = box.childNodes;
			var j;

			for (j = 0; j < list.length; j++) {
				list[j].style.webkitAnimation = name + j + " " + duration + "s linear infinite";
				list[j].style.display = "block";
			}
		}, START_DELAY);
	}

	function createSegmentBox(id) {
		var box = document.createElement("div");
		var keyframes = document.createElement("style");
		var holder = document.createElement("div");

		box.id = id + "-segments";
		keyframes.id = id + "-keyframes";
		holder.id = id + "-holder";
		holder.appendChild(box);
		byId("segments").appendChild(holder);
		document.head.appendChild(keyframes);
	}

	// The sign of the watts gives the direction of the moving segments.
	// A warm flow is drawn in orange.
	function setFlow(id, watts, warm) {
		var active = hasValue(watts) && Math.abs(watts) >= MIN_FLOW_W;
		var direction = watts < 0 ? -1 : 1;
		var flow = byId(id);
		var holder;

		if (!byId(id + "-holder")) {
			createSegmentBox(id);
		}
		holder = byId(id + "-holder");

		flow.style.display = active ? "block" : "none";
		setAttribute(flow, "class", warm ? "flow warm" : "flow");
		holder.style.display = active ? "block" : "none";
		holder.className = warm ? "warm" : "";

		// Rebuilding restarts the animation: do it only when the direction changes.
		if (active && holder.getAttribute("data-direction") !== String(direction)) {
			holder.setAttribute("data-direction", direction);
			buildSegments(id, direction);
		}
	}

	function showState(id, key) {
		var element = byId(id);
		// Badges keep their arrow: the text goes in a child element.
		var label = byId(id + "-text") ? id + "-text" : id;

		setText(label, TEXTS[language][key]);
		element.className = "state " + key;
	}

	// Draw the dashed connectors. Their horizontal ends stay at the same distance
	// from the value text, the other ends are fixed points of the scene.
	function layoutLinks() {
		var GAP = 8;
		var height = document.querySelector(".dashboard").offsetHeight;
		var middle = height / 2;
		var bottom = height - 55;

		function valueLeft(id) {
			var value = byId(id);

			return value.offsetParent.offsetLeft + value.offsetLeft;
		}

		function valueRight(id) {
			return valueLeft(id) + byId(id).offsetWidth;
		}

		function draw(id, d) {
			setAttribute(byId(id), "d", d);
		}

		setAttribute(byId("links"), "height", height);
		draw("link-load", "M400 70 V" + (middle - 134));
		draw("link-solar", "M" + (valueRight("solar-value") + GAP) + " 54 H310 Q322 54 322 66 V" + (middle - 121));
		draw("link-grid", "M" + (valueLeft("grid-value") - GAP) + " 52 H624 Q612 52 612 64 V" + (middle - 122));
		draw("link-battery", "M302 " + (middle + 137) + " V" + (bottom - 12) + " Q302 " + bottom +
			" 290 " + bottom + " H" + (valueRight("battery-value") + GAP));
	}

	function readTheme() {
		var found = /[?&]theme=([a-z]+)/.exec(window.location.search);

		return found && (found[1] === "auto" || THEMES.indexOf(found[1]) >= 0) ? found[1] : DEFAULT_THEME;
	}

	// Sunrise and sunset in minutes of the local clock (NOAA approximation).
	function sunTimes(now) {
		var year = now.getFullYear();
		var day = (Date.UTC(year, now.getMonth(), now.getDate()) - Date.UTC(year, 0, 0)) / 86400000;
		var angle = 2 * Math.PI * (day - 1) / 365;
		var latitude = LATITUDE * Math.PI / 180;
		// Minutes east of Greenwich, without and with daylight saving time.
		var standard = -Math.max(new Date(year, 0, 1).getTimezoneOffset(), new Date(year, 6, 1).getTimezoneOffset());
		var offset = -now.getTimezoneOffset();
		var equation = 229.18 * (0.000075 + 0.001868 * Math.cos(angle) - 0.032077 * Math.sin(angle) -
			0.014615 * Math.cos(2 * angle) - 0.040849 * Math.sin(2 * angle));
		var declination = 0.006918 - 0.399912 * Math.cos(angle) + 0.070257 * Math.sin(angle) -
			0.006758 * Math.cos(2 * angle) + 0.000907 * Math.sin(2 * angle) -
			0.002697 * Math.cos(3 * angle) + 0.00148 * Math.sin(3 * angle);
		// 90.833 degrees from the zenith: the upper edge of the sun on the horizon.
		var cosine = Math.cos(90.833 * Math.PI / 180) / (Math.cos(latitude) * Math.cos(declination)) -
			Math.tan(latitude) * Math.tan(declination);
		var half = Math.acos(Math.max(-1, Math.min(1, cosine))) * 720 / Math.PI;
		var noon = 720 - standard - equation + offset;

		return { sunrise: noon - half, sunset: noon + half };
	}

	function themeByTime() {
		var now = new Date();
		var minutes = now.getHours() * 60 + now.getMinutes();
		var sun = sunTimes(now);

		if (Math.abs(minutes - sun.sunrise) <= TWILIGHT) {
			return "dawn";
		}

		if (Math.abs(minutes - sun.sunset) <= TWILIGHT) {
			return "sunset";
		}

		if (minutes > sun.sunrise && minutes < sun.sunset) {
			return minutes < sun.sunrise + MORNING ? "morning" : "day";
		}

		return minutes > sun.sunset && minutes <= sun.sunset + DUSK ? "dusk" : "night";
	}

	// Write the chosen theme in the address, or remove it when it is the default one.
	function writeTheme(name) {
		var query = window.location.search.replace(/^\?/, "").replace(/(^|&)theme=[^&]*/g, "").replace(/^&/, "");
		var address;

		if (name !== DEFAULT_THEME) {
			query += (query ? "&" : "") + "theme=" + name;
		}

		address = window.location.pathname + (query ? "?" + query : "");

		if (window.history.replaceState) {
			window.history.replaceState(null, "", address);
		} else {
			window.location.replace(address);
		}
	}

	function endForcedTheme() {
		var slot;

		if (!AUTO_THEME || chosenTheme === "auto") {
			return;
		}

		slot = themeByTime();

		if (chosenSlot === "") {
			chosenSlot = slot;
		} else if (slot !== chosenSlot) {
			chosenTheme = "auto";
			writeTheme(chosenTheme);
		}
	}

	// From December to Epiphany.
	function christmasTime() {
		var today = new Date();

		return today.getMonth() === 11 || (today.getMonth() === 0 && today.getDate() <= 6);
	}

	// "clear", "partly", "overcast", "storm", "fog" or "snow"; "" without weather.
	function skyFor(condition, degrees) {
		if (WEATHER_ICONS.indexOf(condition) < 0) {
			return "";
		}

		if (/snowy/.test(condition) || (christmasTime() && /rainy|pouring/.test(condition)) ||
			(hasValue(degrees) && Math.round(degrees) <= SNOW_BELOW && /rainy|pouring|cloudy/.test(condition))) {
			return "snow";
		}

		if (/pouring|lightning|hail/.test(condition)) {
			return "storm";
		}

		if (condition === "fog") {
			return "fog";
		}

		if (condition === "partlycloudy") {
			return "partly";
		}

		return /rainy|cloudy|windy-variant|exceptional/.test(condition) ? "overcast" : "clear";
	}

	// The background of the theme: under bad weather it has no sun, moon or stars.
	function showSky() {
		var name = "background" + (theme === "day" ? "" : "-" + theme) + (/overcast|storm|fog|snow/.test(sky) ? "-" + sky : "");

		setAttribute(byId("background"), "src", "images/scene/" + name + ".svg");
		setAttribute(document.querySelector("main"), "data-sky", sky);
	}

	// Temperature and icon next to the date.
	function showWeather() {
		var weather = readings.weather || {};
		var condition = forcedWeather ? forcedWeather[1] : weather.condition;
		var degrees = hasValue(weather.temperature) ? Math.round(weather.temperature) + "\u00b0" : MISSING + "\u00b0";
		var icon = byId("weather-icon");
		var folder = document.body.className.indexOf("theme-night") >= 0 ? "night" : "day";
		var now = new Date();
		var minutes = now.getHours() * 60 + now.getMinutes();
		var sun = sunTimes(now);
		var path;

		// Without a weather entity there is nothing to show next to the date.
		byId("weather").style.display = demo || entities.weather ? "inline" : "none";
		setText("weather-temperature", degrees);
		sky = skyFor(condition, weather.temperature);
		showSky();

		if (WEATHER_ICONS.indexOf(condition) < 0) {
			icon.style.display = "none";
			return;
		}

		// Home Assistant has one state for partly cloudy, by day and by night.
		if (condition === "partlycloudy" && (minutes < sun.sunrise || minutes > sun.sunset)) {
			condition = "partlycloudy-moon";
		}
		path = "images/weather/" + folder + "/" + (condition === "windy-variant" ? "windy" : condition) + ".svg";

		icon.style.display = "inline";
		setAttribute(icon, "src", path);
	}

	function applyTheme() {
		var icons = ["solar", "load", "grid", "navbar", "refresh", "arrow-left", "arrow-right"];
		var next;
		var dark;
		var i;

		endForcedTheme();
		next = chosenTheme === "auto" ? themeByTime() : chosenTheme;
		// Dusk is dark enough to share the house, the icons and the texts of the night.
		dark = next === "night" || next === "dusk";

		if (next === theme) {
			return;
		}

		theme = next;
		document.body.className = "theme-" + theme + (theme === "dusk" ? " theme-night" : "");
		showSky();
		byId("house").src = "images/scene/house" + (dark ? "-night" : "") + ".svg";

		for (i = 0; i < icons.length; i++) {
			byId("icon-" + icons[i]).src = "images/icons/" + icons[i] + (dark ? "-night" : "") + ".svg";
		}
	}

	// Move to the previous (-1) or next (1) theme. Going back to the theme of the
	// current time makes it automatic again.
	function changeTheme(step) {
		var index = THEMES.indexOf(theme) + step;
		var name = THEMES[(index + THEMES.length) % THEMES.length];

		chosenTheme = AUTO_THEME && name === themeByTime() ? "auto" : name;
		chosenSlot = "";
		applyTheme();
		// The weather icons differ between day and night themes.
		showWeather();
		writeTheme(chosenTheme);
	}

	// Class of the battery title, which gives the gauge its colour.
	function batteryClass(percent) {
		var shown = hasValue(percent) ? Math.round(percent) : null;

		if (shown === null || shown > BATTERY_LOW) {
			return "label";
		}

		return shown > BATTERY_EMPTY ? "label battery-low" : "label battery-empty";
	}

	function render() {
		var percent = readings.batteryPercent;

		setText("solar-value", formatPower(readings.solarW));
		setText("load-value", formatPower(readings.loadW));
		setText("grid-value", formatPower(readings.gridW));
		setText("battery-value", formatPower(readings.batteryW));

		showState("grid-state", describeFlow(readings.gridW, "importing", "exporting"));
		showState("battery-state", describeFlow(readings.batteryW, "discharging", "charging"));

		setText("battery-level", hasValue(percent) ? Math.round(percent) : MISSING);
		setAttribute(byId("battery-label"), "class", batteryClass(percent));
		byId("battery-fill").style.width = (hasValue(percent) ? Math.max(0, Math.min(100, percent)) : 0) + "%";
		// A nearly full fill reaches the rounded right side too.
		byId("battery-fill").style.borderRadius = percent >= 95 ? "5px" : "5px 0 0 5px";

		setFlow("solar-flow", readings.solarW);
		setFlow("load-flow", readings.loadW, readings.solarW < readings.loadW);
		// The grid path goes from the inverter to the pole, which is exporting.
		setFlow("grid-flow", -readings.gridW, readings.gridW > 0);
		setFlow("battery-flow", readings.batteryW, readings.batteryW > 0);
		layoutLinks();
	}

	function twoDigits(number) {
		return (number < 10 ? "0" : "") + number;
	}

	function showStatus() {
		var text = problem ? TEXTS[language][problem] : "";

		if (problem && lastReading) {
			text += " \u00b7 " + TEXTS[language].lastData + " " + lastReading;
		}

		setText("status-text", text);
		byId("status").style.display = problem ? "block" : "none";
	}

	function readToken() {
		try {
			return window.localStorage.getItem(TOKEN_KEY) || "";
		} catch (error) {
			return "";
		}
	}

	function saveToken(value) {
		try {
			window.localStorage.setItem(TOKEN_KEY, value);
		} catch (error) {
			// The token lasts until the page is reloaded.
		}
	}

	function askToken(message) {
		token = (window.prompt(message) || "").replace(/\s+/g, "");
		saveToken(token);
		return token !== "";
	}

	// Read one address of the Home Assistant REST API. status is 0 without an answer.
	function request(path, done) {
		var xhr = new XMLHttpRequest();
		var finished = false;
		var timer;

		function finish(status, data) {
			if (!finished) {
				finished = true;
				window.clearTimeout(timer);
				done(status, data);
			}
		}

		timer = window.setTimeout(function () {
			finish(0, null);
			xhr.abort();
		}, REQUEST_TIMEOUT_MS);

		xhr.onreadystatechange = function () {
			var data = null;

			if (xhr.readyState !== 4) {
				return;
			}

			try {
				data = JSON.parse(xhr.responseText);
			} catch (error) {
				data = null;
			}

			finish(xhr.status, data);
		};

		try {
			xhr.open("GET", (api.url || "").replace(/\/+$/, "") + path, true);
			xhr.setRequestHeader("Authorization", "Bearer " + token);
			xhr.send();
		} catch (error) {
			// A wrong address or a token with characters that a header cannot hold.
			finish(0, null);
		}
	}

	// Watts of an entity, or null when it has no reading.
	function watts(state) {
		var value = state ? parseFloat(state.state) : NaN;
		var unit = state && state.attributes ? state.attributes.unit_of_measurement : "";

		if (!isFinite(value)) {
			return null;
		}

		return unit === "kW" ? value * 1000 : value;
	}

	function toReadings(states) {
		var solar = watts(states.solarPower);
		var grid = watts(states.gridPower);
		var battery = watts(states.batteryPower);
		var load = watts(states.loadPower);
		var percent = states.batteryLevel ? parseFloat(states.batteryLevel.state) : NaN;
		var weather = states.weather;

		if (grid !== null && api.gridPositive === "export") {
			grid = -grid;
		}

		if (battery !== null && api.batteryPositive === "charge") {
			battery = -battery;
		}

		if (!entities.loadPower && solar !== null && grid !== null && battery !== null) {
			load = Math.max(0, solar + grid + battery);
		}

		return {
			solarW: solar,
			loadW: load,
			gridW: grid,
			batteryW: battery,
			batteryPercent: isFinite(percent) ? percent : null,
			weather: weather ? { condition: weather.state, temperature: (weather.attributes || {}).temperature } : null
		};
	}

	// Read the entities one after the other, then wait before starting again,
	// so requests never overlap.
	function poll() {
		var names = Object.keys(entities).filter(function (name) {
			return entities[name];
		});
		var states = {};

		function fail() {
			problem = "offline";
			showStatus();
			window.setTimeout(poll, POLL_INTERVAL_MS);
		}

		function next(index) {
			if (index === names.length) {
				var now = new Date();

				problem = "";
				lastReading = twoDigits(now.getHours()) + ":" + twoDigits(now.getMinutes());
				readings = toReadings(states);
				render();
				showWeather();
				showStatus();
				window.setTimeout(poll, POLL_INTERVAL_MS);
				return;
			}

			request("/api/states/" + encodeURIComponent(entities[names[index]]), function (status, data) {
				if (status === 401) {
					if (askToken("Home Assistant refused the token. Paste a valid one:")) {
						poll();
					} else {
						problem = "noToken";
						showStatus();
					}
					return;
				}

				// An entity that does not exist is a missing reading, not a lost connection.
				if (status !== 404 && (status !== 200 || !data)) {
					fail();
					return;
				}

				states[names[index]] = status === 200 ? data : null;
				next(index + 1);
			});
		}

		next(0);
	}

	function connect() {
		token = readToken();

		if (!token && !askToken("Paste your Home Assistant long-lived access token:")) {
			problem = "noToken";
			showStatus();
			return;
		}

		poll();
	}

	function showClock() {
		var now = new Date();
		var time = twoDigits(now.getHours()) + ":" + twoDigits(now.getMinutes());
		var date = TEXTS[language].days[now.getDay()] + " " + now.getDate() + " " + TEXTS[language].months[now.getMonth()];

		setText("clock-time", time);
		setText("clock-date", date);
	}

	// Clock, theme and weather icon can only change when the minute does.
	function tick() {
		var minute = new Date().getMinutes();

		if (minute !== shownMinute) {
			shownMinute = minute;
			showClock();
			applyTheme();
			showWeather();
		}
	}

	function translate() {
		var elements = document.querySelectorAll("[data-text]");
		var i;

		for (i = 0; i < elements.length; i++) {
			elements[i].textContent = TEXTS[language][elements[i].getAttribute("data-text")];
		}

		// The flag shows the current language; the label names the one it switches to.
		byId("language-flag").src = language === "it" ? "images/flags/it.svg" : "images/flags/gb.svg";
		byId("language-button").setAttribute("aria-label", language === "it" ? "English" : "Italiano");

		byId("navbar-button").setAttribute("aria-label", TEXTS[language].systemBar);
		byId("refresh-button").setAttribute("aria-label", TEXTS[language].refresh);
		document.documentElement.lang = language;
		showClock();
		render();
		showStatus();
	}

	byId("language-button").addEventListener("click", function () {
		language = language === "it" ? "en" : "it";
		saveLanguage();
		translate();
	}, false);

	// The browser cannot control the system bar: tools/navbar-hider/navbar-hider.sh reads this
	// message on the tablet and remembers whether the bar is hidden.
	byId("navbar-button").addEventListener("click", function () {
		console.log("NAVBAR_HIDE");
	}, false);

	byId("previous-theme").addEventListener("click", function () {
		changeTheme(-1);
	}, false);

	byId("next-theme").addEventListener("click", function () {
		changeTheme(1);
	}, false);

	byId("refresh-button").addEventListener("click", function () {
		window.location.reload(true);
	}, false);

	// Without automatic changes, "auto" picks the theme of the time of opening.
	if (!AUTO_THEME && chosenTheme === "auto") {
		chosenTheme = themeByTime();
	}

	tick();
	translate();
	// The page height changes when the system bar is shown or hidden.
	window.addEventListener("resize", layoutLinks, false);
	window.setInterval(tick, 1000);
	// The images of the theme, requested above, are loaded by now.
	window.addEventListener("load", function () {
		document.documentElement.className = "";

		// Ask for the token after the page is on screen.
		if (!demo) {
			window.setTimeout(connect, 500);
		}
	}, false);
}());
