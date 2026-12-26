/*
 * Life in the scene: drifting clouds, birds, fireflies, a plane, shooting stars,
 * and rain, snow, hail, wind, fog and lightning from the weather shown next to the
 * date. ES5 only. Open the page with ?weather=<condition> to try one.
 */

(function () {
	"use strict";

	var config = window.DASHBOARD_CONFIG;

	if (!config || (config.dashboard || {}).sceneEffects === false) {
		return;
	}

	// At this temperature or below, rain and clouds turn into snow. At Christmas
	// time rain is always snow.
	var SNOW_BELOW = 2;
	var TICK_MS = 100;

	var sky = document.getElementById("sky");
	var fall = document.getElementById("sky-fall");
	var flash = document.getElementById("sky-flash");
	var main = sky.parentNode;
	var house = document.getElementById("house");
	var clouds = [];
	var birds = [];
	var flies = [];
	var ticks = 0;
	var flock = null;
	var plane = null;
	var star = null;

	// The condition is the name of the icon that index.js shows.
	function condition() {
		var icon = document.getElementById("weather-icon");
		var found = /([a-z-]+)\.svg$/.exec(icon.getAttribute("src") || "");

		return found && icon.style.display !== "none" ? found[1] : "";
	}

	// From December to Epiphany.
	function christmasTime() {
		var today = new Date();

		return today.getMonth() === 11 || (today.getMonth() === 0 && today.getDate() <= 6);
	}

	function effect() {
		var now = condition();
		var degrees = parseInt(document.getElementById("weather-temperature").textContent, 10);

		if (/snowy/.test(now) || (christmasTime() && /rainy|pouring/.test(now)) ||
			(degrees <= SNOW_BELOW && /rainy|pouring|cloudy/.test(now))) {
			return "snow";
		}

		if (/rainy|pouring/.test(now)) {
			return "rain";
		}

		return { hail: "hail", windy: "wind", fog: "fog" }[now] || "";
	}

	function night() {
		return document.body.className.indexOf("theme-night") >= 0;
	}

	function move(element, x, y, extra) {
		element.style.webkitTransform = "translate3d(" + Math.round(x) + "px, " + Math.round(y) + "px, 0)" + (extra || "");
	}

	// An element of the sky, behind the house. Coordinates are those of the background.
	function create(className) {
		var element = document.createElement("div");

		element.className = className;
		main.insertBefore(element, house);
		return element;
	}

	function setUpClouds() {
		var found = main.querySelectorAll(".cloud");
		var i;
		var start;

		for (i = 0; i < found.length; i++) {
			start = /translate3d\((\d+)px, (\d+)px/.exec(found[i].getAttribute("style"));
			clouds.push({ element: found[i], x: Number(start[1]), y: Number(start[2]), speed: 0.3 + (i % 3) * 0.15 });
		}
	}

	function driftClouds() {
		var fast = effect() === "wind" || effect() === "rain" ? 3 : 1;
		var i;
		var cloud;

		for (i = 0; i < clouds.length; i++) {
			cloud = clouds[i];
			cloud.x += cloud.speed * fast;
			if (cloud.x > 800) {
				cloud.x = -130;
			}
			move(cloud.element, cloud.x, cloud.y);
		}
	}

	// A small flock crosses the sky now and then, on fine or cloudy days.
	function fly() {
		var i;
		var x;

		if (!flock) {
			if (night() || /rain|snow|hail/.test(effect()) || /lightning/.test(condition()) || Math.random() > 0.01) {
				return;
			}
			flock = { age: 0, height: 50 + Math.random() * 100, way: Math.random() < 0.5 ? 1 : -1 };
		}

		for (i = 0; i < birds.length; i++) {
			x = flock.age * 4 - 40 - i * 26;
			birds[i].style.display = "block";
			move(birds[i], flock.way > 0 ? x : 800 - x, flock.height + i * 9 * (i % 2 ? 1 : -1) + 8 * Math.sin((flock.age + i * 7) / 12),
				(flock.age + i) % 6 < 3 ? " scale(1, 1)" : " scale(1, -0.4)");
		}

		if (++flock.age > 240) {
			flock = null;
		}
	}

	// Little lights near the trees at night, when it is dry.
	function glow() {
		var on = night() && !effect();
		var i;
		var t;

		for (i = 0; i < flies.length; i++) {
			t = ticks / 18 + i * 2.1;
			flies[i].style.display = on ? "block" : "none";
			if (on) {
				move(flies[i], (i % 2 ? 700 : 80) + 50 * Math.sin(t * 0.7 + i), 350 + 26 * Math.sin(t) + 6 * Math.sin(t * 3));
				flies[i].style.opacity = Math.max(0.1, Math.sin(t * 2.3)).toFixed(1);
			}
		}
	}

	// A plane by day or night, a shooting star by night.
	function rarely() {
		if (!plane && Math.random() < 0.002) {
			plane = { age: 0, element: create("plane") };
		}
		if (plane) {
			move(plane.element, 820 - plane.age * 2, 30 + plane.age * 0.05);
			plane.element.className = plane.age % 12 < 3 ? "plane blink" : "plane";
			if (++plane.age > 460) {
				main.removeChild(plane.element);
				plane = null;
			}
		}

		if (!star && night() && !effect() && Math.random() < 0.004) {
			star = { age: 0, x: 80 + Math.random() * 500, y: 20 + Math.random() * 60, element: create("shooting-star") };
		}
		if (star) {
			move(star.element, star.x + star.age * 14, star.y + star.age * 5, " rotate(20deg)");
			if (++star.age > 10) {
				main.removeChild(star.element);
				star = null;
			}
		}
	}

	function update() {
		var name = effect();

		if (sky.getAttribute("data-effect") !== name) {
			sky.setAttribute("data-effect", name);
			sky.className = name ? "sky " + name : "sky";
		}

		main.setAttribute("data-clouds", /cloudy|rainy|pouring|snowy|hail|lightning|fog|exceptional/.test(condition()) ? "many" : "few");
	}

	// A flash of lightning every now and then.
	function strike() {
		if (/lightning/.test(condition())) {
			flash.style.display = "block";
			window.setTimeout(function () {
				flash.style.display = "none";
			}, 140);
		}

		window.setTimeout(strike, 4000 + Math.random() * 9000);
	}

	var i;

	for (i = 0; i < 3; i++) {
		birds.push(create("bird"));
	}
	for (i = 0; i < 4; i++) {
		flies.push(create("firefly"));
	}
	setUpClouds();
	fall.style.display = "";
	window.setInterval(function () {
		if (ticks++ % 10 === 0) {
			update();
		}
		driftClouds();
		fly();
		glow();
		rarely();
	}, TICK_MS);
	update();
	strike();
}());
