/*
 * Decorations and visitors for the holidays. ES5 only. It runs before the mascot,
 * which wears the hat of the holiday.
 */

(function () {
	"use strict";

	var config = window.DASHBOARD_CONFIG;

	if (!config || window.Dashboard.preferences.get("decorations") === "off") {
		return;
	}

	var still = window.Dashboard.preferences.still();

	var TICK_MS = 100;
	var COLORS = ["#ff5a5a", "#ffd34d", "#5ad26a", "#4db8ff", "#e8739e"];

	var sky = document.getElementById("sky");
	var main = sky.parentNode;
	var house = document.getElementById("house");
	var ticks = 0;
	var lights = [];
	var flyers = [];
	var pieces = [];

	// Days from the first of January to Easter Sunday (Gregorian computus).
	function easter(year) {
		var a = year % 19;
		var b = Math.floor(year / 100);
		var c = year % 100;
		var h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
		var l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
		var m = Math.floor((a + 11 * h + 22 * l) / 451);
		var month = Math.floor((h + l - 7 * m + 114) / 31);
		var day = (h + l - 7 * m + 114) % 31 + 1;

		return dayOfYear(new Date(year, month - 1, day));
	}

	function dayOfYear(date) {
		return Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
			Date.UTC(date.getFullYear(), 0, 0)) / 86400000);
	}

	function holiday(now) {
		var month = now.getMonth() + 1;
		var date = now.getDate();
		var fromEaster = dayOfYear(now) - easter(now.getFullYear());

		if ((month === 12 && date === 31) || (month === 1 && date === 1)) {
			return "newyear";
		}
		if (month === 1 && date === 6) {
			return "epiphany";
		}
		if (month === 12 || (month === 1 && date < 6)) {
			return "christmas";
		}
		if ((month === 10 && date >= 24) || (month === 11 && date === 1)) {
			return "halloween";
		}
		if (month === 2 && date === 14) {
			return "valentine";
		}
		// The last days of Carnival, up to Shrove Tuesday.
		if (fromEaster >= -52 && fromEaster <= -47) {
			return "carnival";
		}
		if (fromEaster >= -2 && fromEaster <= 1) {
			return "easter";
		}
		return "";
	}

	function move(element, x, y) {
		element.style.webkitTransform = "translate3d(" + Math.round(x) + "px, " + Math.round(y) + "px, 0)";
	}

	// before: the element the new one goes under, in the order of the page.
	function create(className, before) {
		var element = document.createElement("div");

		element.className = className;
		main.insertBefore(element, before);
		return element;
	}

	function decorate(name) {
		return create("decoration " + name, sky);
	}

	// Something that crosses the sky every now and then, the first time soon.
	function addFlyer(name, height, speed, rest, offset) {
		flyers.push({ element: create("flyer " + name, house), height: height, speed: speed, rest: rest, x: -130 - offset });
	}

	function addPieces(count, className) {
		var i;
		var element;

		for (i = 0; i < count; i++) {
			element = create(className, sky);
			element.style.background = COLORS[i % COLORS.length];
			pieces.push({ element: element, x: (i * 137) % 800, y: (i * 89) % 480, speed: 2 + i % 3 });
		}
	}

	var name = holiday(new Date());
	var i;

	if (!name) {
		return;
	}

	main.setAttribute("data-holiday", name);

	if (name === "christmas" || name === "newyear" || name === "epiphany") {
		decorate("christmas");
		lights.push(decorate("lights-a"), decorate("lights-b"));
	}

	if (name === "christmas") {
		addFlyer("sleigh", 70, 3, 500, 0);
	} else if (name === "epiphany") {
		addFlyer("befana", 70, 3, 300, 0);
	} else if (name === "newyear") {
		// Each firework is a ring of dots that opens and fades.
		for (i = 0; i < 24; i++) {
			pieces.push({ element: create("spark", house) });
		}
	} else if (name === "halloween") {
		decorate("halloween");
		addFlyer("witch", 60, 3, 400, 0);
		for (i = 0; i < 3; i++) {
			addFlyer("bat", 90 + i * 34, 4, 80, i * 60);
		}
	} else if (name === "easter" || name === "valentine") {
		decorate(name);
	}

	if (name === "carnival") {
		addPieces(24, "confetti");
	}

	// Without animations only the decorations that stand still remain.
	if (still) {
		for (i = 0; i < flyers.length; i++) {
			flyers[i].element.style.display = "none";
		}
		for (i = 0; i < pieces.length; i++) {
			pieces[i].element.style.display = "none";
		}
		return;
	}

	var burst = { age: 0, x: 200, y: 90 };

	function fireworks() {
		var angle;
		var reach;
		var i;

		if (++burst.age > 24) {
			burst = { age: 0, x: 90 + Math.random() * 620, y: 40 + Math.random() * 90, color: COLORS[Math.floor(Math.random() * 5)] };
		}

		reach = 62 * Math.sin(Math.min(1, burst.age / 18) * Math.PI / 2);
		for (i = 0; i < pieces.length; i++) {
			angle = i * Math.PI * 2 / pieces.length;
			pieces[i].element.style.background = burst.color || COLORS[0];
			pieces[i].element.style.opacity = Math.max(0, 1 - burst.age / 22).toFixed(1);
			move(pieces[i].element, burst.x + Math.cos(angle) * reach * (i % 2 ? 1 : 0.6),
				burst.y + Math.sin(angle) * reach * (i % 2 ? 1 : 0.6) + burst.age / 2);
		}
	}

	window.setInterval(function () {
		var flyer;
		var piece;
		var i;

		ticks++;

		if (lights.length && ticks % 7 === 0) {
			lights[0].style.visibility = ticks % 14 ? "visible" : "hidden";
			lights[1].style.visibility = ticks % 14 ? "hidden" : "visible";
		}

		for (i = 0; i < flyers.length; i++) {
			flyer = flyers[i];
			flyer.x += flyer.speed;
			if (flyer.x > 820 + flyer.rest * flyer.speed) {
				flyer.x = -130;
			}
			move(flyer.element, flyer.x, flyer.height + 10 * Math.sin(flyer.x / 40));
		}

		if (name === "newyear") {
			fireworks();
		} else {
			for (i = 0; i < pieces.length; i++) {
				piece = pieces[i];
				piece.y = piece.y > 480 ? -10 : piece.y + piece.speed;
				move(piece.element, piece.x + 14 * Math.sin((ticks + i * 9) / 9), piece.y);
			}
		}
	}, TICK_MS);
}());
