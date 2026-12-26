/*
 * The season of the year: blossom in spring, fruit in summer, red leaves and
 * pumpkins in autumn, snowy trees in winter, butterflies while it is warm. ES5 only. Open the page with ?season=<name> to try one.
 */

(function () {
	"use strict";

	if (!window.DASHBOARD_CONFIG) {
		return;
	}

	var TICK_MS = 200;
	var NAMES = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"];
	// Where the butterflies flutter, in the coordinates of the background.
	var SPOTS = [[140, 380], [640, 396]];

	var forced = /[?&]season=(spring|summer|autumn|winter)/.exec(window.location.search);
	var season = forced ? forced[1] : NAMES[new Date().getMonth()];
	var layer = document.getElementById("season");
	var sky = document.getElementById("sky");
	var butterflies = [];
	var ticks = 0;
	var i;

	window.SEASON = season;

	// Each season dresses the trees and the fields; snow brings winter at once.
	function decorate() {
		var name = sky.getAttribute("data-effect") === "snow" ? "winter" : season;

		layer.src = "images/effects/season-" + name + ".svg";
		layer.style.display = "block";
	}

	function flutter() {
		var on = !/theme-(night|dusk)/.test(document.body.className) && !sky.getAttribute("data-effect");
		var t;

		ticks++;
		for (i = 0; i < butterflies.length; i++) {
			t = ticks / 9 + i * 2.6;
			butterflies[i].style.display = on ? "block" : "none";
			if (on) {
				butterflies[i].style.webkitTransform = "translate3d(" + Math.round(SPOTS[i][0] + 42 * Math.sin(t * 0.6)) + "px, " +
					Math.round(SPOTS[i][1] + 12 * Math.sin(t * 1.7)) + "px, 0) scaleX(" + (ticks % 2 ? 1 : 0.4) + ")";
			}
		}
	}

	// It is not autumn yet when the page stays open over the end of summer.
	function refresh() {
		var now = forced ? forced[1] : NAMES[new Date().getMonth()];

		if (now !== season) {
			window.location.reload();
			return;
		}
		decorate();
	}

	if (season === "spring" || season === "summer") {
		for (i = 0; i < SPOTS.length; i++) {
			butterflies.push(document.createElement("span"));
			butterflies[i].className = "butterfly";
			sky.parentNode.insertBefore(butterflies[i], sky);
		}
		window.setInterval(flutter, TICK_MS);
	}

	decorate();
	window.setTimeout(decorate, 3000);
	window.setInterval(refresh, 60000);
}());
