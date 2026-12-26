/*
 * The sky behind the house and the weather shown next to the date.
 */

(function () {
	"use strict";

	var dashboard = window.Dashboard;

	if (!dashboard) {
		return;
	}

	var entities = dashboard.entities;
	var byId = dashboard.byId;
	var setText = dashboard.setText;
	var setAttribute = dashboard.setAttribute;
	var hasValue = dashboard.hasValue;
	var MISSING = dashboard.MISSING;

	// At this temperature or below, rain and clouds turn into snow. At Christmas
	// time rain is always snow.
	var SNOW_BELOW = 2;

	// What the sky looks like, from the weather condition.
	var sky = "";

	// The last weather reading.
	var latest = null;
	// Temporary, to look at the icons: ?weather=<condition>.
	var forcedWeather = /[?&]weather=([a-z-]+)/.exec(window.location.search);
	// Weather states of Home Assistant, each with its icon.
	var WEATHER_ICONS = ["sunny", "clear-night", "partlycloudy", "cloudy", "fog", "rainy", "pouring", "snowy",
		"snowy-rainy", "hail", "lightning", "lightning-rainy", "windy", "windy-variant", "exceptional"];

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
		var name = "background" + (dashboard.theme() === "day" ? "" : "-" + dashboard.theme()) + (/overcast|storm|fog|snow/.test(sky) ? "-" + sky : "");

		setAttribute(byId("background"), "src", "images/scene/" + name + ".svg");
		setAttribute(document.querySelector("main"), "data-sky", sky);
	}

	// Temperature and icon next to the date.
	function showWeather() {
		var weather = latest || {};
		var condition = forcedWeather ? forcedWeather[1] : weather.condition;
		var degrees = hasValue(weather.temperature) ? Math.round(weather.temperature) + "\u00b0" : MISSING + "\u00b0";
		var icon = byId("weather-icon");
		var folder = document.body.className.indexOf("theme-night") >= 0 ? "night" : "day";
		var now = new Date();
		var minutes = now.getHours() * 60 + now.getMinutes();
		var sun = dashboard.sunTimes(now);
		var path;

		// Without a weather entity there is nothing to show next to the date.
		byId("weather").style.display = dashboard.demo || entities.weather ? "inline" : "none";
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

	dashboard.showSky = showSky;
	dashboard.showWeather = showWeather;
	dashboard.setWeather = function (weather) {
		latest = weather;
		showWeather();
	};
}());
