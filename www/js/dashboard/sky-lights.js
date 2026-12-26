/*
 * The sun and the moon, moving along an arc over the house. They go behind the
 * hills, which horizon-*.svg draws again over them.
 */

(function () {
	"use strict";

	var dashboard = window.Dashboard;

	if (!dashboard) {
		return;
	}

	var byId = dashboard.byId;
	var setAttribute = dashboard.setAttribute;

	var SIZE = 72;
	// The path across the sky, in the coordinates of the background: it rises behind
	// the hills, passes between the top readings and the roof, and sets on the right.
	var ARC = [[60, 320], [105, 215], [185, 125], [290, 100], [400, 97], [520, 99], [615, 105], [695, 185], [745, 320]];
	// Minutes before and after sunrise and sunset in which each one is in the sky.
	var SUN_BEFORE = 30;
	var SUN_AFTER = 45;
	var MOON_BEFORE = 30;
	var MOON_AFTER = 30;
	var DAY_MINUTES = 1440;

	// Where they are now, for the touch: empty when hidden.
	var shown = [];

	// part: 0 rising, 1 set.
	function point(part) {
		var at = part * (ARC.length - 1);
		var i = Math.min(ARC.length - 2, Math.floor(at));
		var rest = at - i;

		return [
			Math.round(ARC[i][0] + (ARC[i + 1][0] - ARC[i][0]) * rest),
			Math.round(ARC[i][1] + (ARC[i + 1][1] - ARC[i][1]) * rest)
		];
	}

	// The minute that stands for a theme chosen with the arrows.
	function minuteOf(theme, sun) {
		return {
			dawn: sun.sunrise + 10,
			morning: sun.sunrise + 120,
			day: sun.sunrise + (sun.sunset - sun.sunrise) * 0.65,
			sunset: sun.sunset - 15,
			dusk: sun.sunset + 40,
			night: sun.sunset + (DAY_MINUTES - sun.sunset + sun.sunrise) * 0.65
		}[theme] % DAY_MINUTES;
	}

	function show(kind, part, visible, opacity) {
		var element = byId(kind);
		var place;

		if (!visible || part < 0 || part > 1) {
			element.style.display = "none";
			return;
		}

		place = point(part);
		element.style.display = "block";
		element.style.opacity = opacity;
		element.style.webkitTransform = "translate3d(" + (place[0] - SIZE / 2) + "px, " + (place[1] - SIZE / 2) + "px, 0)";
		shown.push({ kind: kind, x: place[0], y: place[1] });
	}

	// sky: what weather.js sees; under bad weather there is nothing to show.
	function placeLights(sky) {
		var theme = dashboard.theme();
		var now = new Date();
		var sun = dashboard.sunTimes(now);
		var minutes = dashboard.forcedTheme() ? minuteOf(theme, sun) : now.getHours() * 60 + now.getMinutes();
		var fair = !/overcast|storm|fog|snow/.test(sky);
		var rise = sun.sunrise - SUN_BEFORE;
		var moonRise = sun.sunset - MOON_BEFORE;
		var night = DAY_MINUTES - moonRise + sun.sunrise + MOON_AFTER;
		var low = theme === "dawn" ? "-dawn" : theme === "sunset" || theme === "dusk" ? "-sunset" : "";
		var suffix = theme === "day" ? "" : "-" + theme;

		shown = [];
		setAttribute(byId("sun"), "src", "images/scene/sun" + low + ".svg");
		setAttribute(byId("horizon"), "src", "images/scene/horizon" + suffix + ".svg");
		byId("horizon").style.display = fair ? "block" : "none";

		show("sun", (minutes - rise) / (sun.sunset + SUN_AFTER - rise), fair, 1);
		show("moon", ((minutes - moonRise + DAY_MINUTES) % DAY_MINUTES) / night, fair,
			theme === "night" || theme === "dusk" ? 1 : 0.55);
	}

	dashboard.placeLights = placeLights;
	dashboard.skyLights = function () {
		return shown;
	};
}());
