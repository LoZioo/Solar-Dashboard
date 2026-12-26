/*
 * Times of day: sunrise and sunset, the theme and the arrows that change it.
 */

(function () {
	"use strict";

	var dashboard = window.Dashboard;

	if (!dashboard) {
		return;
	}

	var byId = dashboard.byId;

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
	// The theme of the settings, "auto" to follow the time of day. The arrows
	// replace it for a while.
	var defaultTheme = dashboard.preferences.get("theme");

	var theme = "";
	var chosenTheme = readTheme();
	// Time slot in which a forced theme was chosen: it lasts until the next one.
	var chosenSlot = "";

	function readTheme() {
		var found = /[?&]theme=([a-z]+)/.exec(window.location.search);

		return found && THEMES.indexOf(found[1]) >= 0 ? found[1] : dashboard.preferences.get("theme");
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

		if (name !== defaultTheme) {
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

		if (chosenTheme === defaultTheme) {
			return;
		}

		slot = themeByTime();

		if (chosenSlot === "") {
			chosenSlot = slot;
		} else if (slot !== chosenSlot) {
			chosenTheme = defaultTheme;
			writeTheme(chosenTheme);
		}
	}

	function applyTheme() {
		var icons = ["solar", "load", "grid", "navbar", "refresh", "settings", "arrow-left", "arrow-right"];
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
		dashboard.showSky();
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

		chosenTheme = defaultTheme === "auto" && name === themeByTime() ? "auto" : name;
		chosenSlot = "";
		applyTheme();
		// The weather icons differ between day and night themes.
		dashboard.showWeather();
		writeTheme(chosenTheme);
	}

	// Keep a theme, or follow the time of day again with "auto".
	dashboard.setFixedTheme = function (name) {
		defaultTheme = name;
		chosenTheme = name;
		chosenSlot = "";
		applyTheme();
		dashboard.showWeather();
		writeTheme(name);
	};

	dashboard.applyTheme = applyTheme;
	dashboard.changeTheme = changeTheme;
	dashboard.sunTimes = sunTimes;
	// Whether the theme was chosen with the arrows.
	dashboard.forcedTheme = function () {
		return chosenTheme !== "auto";
	};
	dashboard.theme = function () {
		return theme;
	};
}());
