/*
 * The stage of the mascot and the basic actions its activities are made of.
 * Positions are in the pixels of the 800 x 380 scene. ES5 only.
 */

(function () {
	"use strict";

	var config = window.DASHBOARD_CONFIG;

	if (!config || (config.dashboard || {}).mascot === false) {
		return;
	}

	var SIZE = 72;
	// Where the feet are on the ground and on the lower edge of the panels.
	var GROUND = 366;
	var ROOF = 154;
	var STEP = 4;
	var LEFT = 130;
	var RIGHT = 670;
	// At this temperature or below the mascot shivers outside.
	var COLD = 5;
	// The door of the house, and the glass of the two upper windows.
	var DOOR = 411;
	var WINDOWS = [{ left: 400, height: 40 }, { left: 466, height: 34 }];
	// The order of the frames in images/mascot/clawd.svg.
	var NAMES = ("stand walkA walkB blink waveA waveB jump sleepA sleepB coffee sip wipeA wipeB fixA fixB " +
		"shelter shelterA shelterB shades boltA boltB telescope readA readB waterA waterB balloon flyA flyB " +
		"star hat danceA danceB cookA cookB liftA liftB phone snow1 snow2 snow3 ball splash witch party bunny").split(" ");

	function create(className, parent) {
		var created = document.createElement("span");

		created.className = className;
		parent.appendChild(created);
		return created;
	}

	var stage = document.getElementById("mascot");
	// A butterfly, a ball, a snowman and so on, behind the mascot.
	var friend = create("sprite", stage);
	var element = create("sprite", stage);
	var hat = create("sprite", element);
	// The mascot seen through a window, and what leaves the window.
	var room = create("mascot-window", stage);
	var inside = create("sprite", room);
	var puffs = [create("puff", stage), create("puff", stage), create("puff", stage)];
	var mascot = { x: 420, y: GROUND, facing: 1, ticks: 0 };

	function byId(id) {
		return document.getElementById(id);
	}

	function weather() {
		return byId("sky").getAttribute("data-effect") || "";
	}

	function storm() {
		return /lightning/.test(byId("weather-icon").getAttribute("src") || "");
	}

	function raining() {
		return /rainy|pouring/.test(byId("weather-icon").getAttribute("src") || "") && weather() !== "snow";
	}

	function fine() {
		return /(sunny|partlycloudy)\.svg$/.test(byId("weather-icon").getAttribute("src") || "") && !(degrees() <= COLD);
	}

	function degrees() {
		return parseInt(byId("weather-temperature").textContent, 10);
	}

	function night() {
		return document.body.className.indexOf("theme-night") >= 0;
	}

	function between(from, to) {
		return Math.round(from + Math.random() * (to - from));
	}

	function pick(list) {
		return list[between(0, list.length - 1)];
	}

	function frame(target, name) {
		target.style.backgroundPosition = -NAMES.indexOf(name) * SIZE + "px 0";
	}

	function place(target, left, top, scale) {
		target.style.webkitTransform = "translate3d(" + Math.round(left) + "px, " + Math.round(top) + "px, 0) scaleX(" + scale + ")";
	}

	// Show the friend sprite with its feet at the given point.
	function showFriend(name, left, feet) {
		friend.style.display = "block";
		frame(friend, name);
		place(friend, left - SIZE / 2, feet - SIZE, 1);
	}

	function show(name) {
		var shiver = 0;

		if (mascot.y === GROUND) {
			// The umbrella is only needed out in the rain.
			if (raining()) {
				name = { stand: "shelter", blink: "shelter", walkA: "shelterA", walkB: "shelterB" }[name] || name;
			}

			if (degrees() <= COLD && (name === "stand" || name === "shelter")) {
				shiver = mascot.ticks % 2 ? 1 : -1;
			}
		}

		element.style.display = "block";
		frame(element, name);
		place(element, mascot.x - SIZE / 2 + shiver, mascot.y - SIZE, mascot.facing);
		hat.style.visibility = /^cook|^dance/.test(name) ? "hidden" : "";
	}

	// Actions

	function wait(duration) {
		var age = 0;

		return function () {
			return ++age >= duration;
		};
	}

	function once(action) {
		return function () {
			action();
			return true;
		};
	}

	// Call step on every tick with the elapsed fraction and mascot.ticks.
	function during(duration, step) {
		var age = 0;

		return function () {
			step(age / duration, age);
			return ++age >= duration;
		};
	}

	function walk(target, names, speed) {
		var age = 0;
		var pace = speed || STEP;

		return function () {
			var distance = target - mascot.x;

			if (Math.abs(distance) <= pace) {
				mascot.x = target;
				show("stand");
				return true;
			}

			mascot.facing = distance > 0 ? 1 : -1;
			mascot.x += pace * mascot.facing;
			show((names || ["walkA", "walkB"])[Math.floor(age++ / 2) % 2]);
			return false;
		};
	}

	// Alternate some frames, for a number of mascot.ticks.
	function play(names, duration, speed) {
		return during(duration, function (part, age) {
			mascot.facing = 1;
			show(names[Math.floor(age / speed) % names.length]);
		});
	}

	// A hop along an arc to another place.
	function jump(targetX, targetY) {
		var age = 0;
		var startX;
		var startY;

		return function () {
			var part;

			if (age === 0) {
				startX = mascot.x;
				startY = mascot.y;
				mascot.facing = targetX >= mascot.x ? 1 : -1;
			}

			part = ++age / 8;
			mascot.x = Math.round(startX + (targetX - startX) * part);
			mascot.y = Math.round(startY + (targetY - startY) * part - 40 * Math.sin(Math.PI * part));
			if (part >= 1) {
				mascot.x = targetX;
				mascot.y = targetY;
			}
			show(part < 1 ? "jump" : "stand");
			return part >= 1;
		};
	}

	// Small texts rising from a point: Zs, music notes, steam, hearts.
	function emit(text, left, top, age) {
		var i;
		var part;

		for (i = 0; i < puffs.length; i++) {
			part = ((age + i * 8) % 24) / 24;
			puffs[i].textContent = text;
			puffs[i].style.display = age >= i * 4 ? "block" : "none";
			puffs[i].style.fontSize = Math.round(11 + part * 12) + "px";
			puffs[i].style.opacity = (1 - part).toFixed(2);
			place(puffs[i], left + part * 30, top - part * 55, 1);
		}
	}

	function tidy() {
		var i;

		friend.style.display = "none";
		for (i = 0; i < puffs.length; i++) {
			puffs[i].style.display = "none";
		}
	}

	// x, y, facing and ticks change while it runs: the other scripts read them here.
	mascot.GROUND = GROUND;
	mascot.ROOF = ROOF;
	mascot.STEP = STEP;
	mascot.LEFT = LEFT;
	mascot.RIGHT = RIGHT;
	mascot.DOOR = DOOR;
	mascot.WINDOWS = WINDOWS;
	mascot.stage = stage;
	mascot.friend = friend;
	mascot.element = element;
	mascot.hat = hat;
	mascot.room = room;
	mascot.inside = inside;
	mascot.create = create;
	mascot.byId = byId;
	mascot.weather = weather;
	mascot.storm = storm;
	mascot.raining = raining;
	mascot.fine = fine;
	mascot.night = night;
	mascot.between = between;
	mascot.pick = pick;
	mascot.frame = frame;
	mascot.showFriend = showFriend;
	mascot.show = show;
	mascot.wait = wait;
	mascot.once = once;
	mascot.during = during;
	mascot.walk = walk;
	mascot.play = play;
	mascot.jump = jump;
	mascot.emit = emit;
	mascot.tidy = tidy;
	window.Mascot = mascot;
}());
