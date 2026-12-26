/*
 * The Claude Code mascot living around the house, and the flag waving in the same
 * pixel style. ES5 only, like index.js. One slow timer drives everything, to spare
 * the tablet. Positions are in the pixels of the 800 x 380 scene.
 * Open the page with ?mascot=<name> to watch one of the ACTIVITIES again and again.
 */

(function () {
	"use strict";

	var config = window.DASHBOARD_CONFIG;

	if (!config || (config.dashboard || {}).mascot === false) {
		return;
	}

	var TICK_MS = 150;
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
	var x = 420;
	var y = GROUND;
	var facing = 1;
	var ticks = 0;
	var recent = [];
	// Actions still to do. Each returns true when it is over.
	var queue = [];
	var forced = /[?&]mascot=([a-z]+)/.exec(window.location.search);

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

		if (y === GROUND) {
			// The umbrella is only needed out in the rain.
			if (raining()) {
				name = { stand: "shelter", blink: "shelter", walkA: "shelterA", walkB: "shelterB" }[name] || name;
			}

			if (degrees() <= COLD && (name === "stand" || name === "shelter")) {
				shiver = ticks % 2 ? 1 : -1;
			}
		}

		element.style.display = "block";
		frame(element, name);
		place(element, x - SIZE / 2 + shiver, y - SIZE, facing);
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

	// Call step on every tick with the elapsed fraction and ticks.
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
			var distance = target - x;

			if (Math.abs(distance) <= pace) {
				x = target;
				show("stand");
				return true;
			}

			facing = distance > 0 ? 1 : -1;
			x += pace * facing;
			show((names || ["walkA", "walkB"])[Math.floor(age++ / 2) % 2]);
			return false;
		};
	}

	// Alternate some frames, for a number of ticks.
	function play(names, duration, speed) {
		return during(duration, function (part, age) {
			facing = 1;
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
				startX = x;
				startY = y;
				facing = targetX >= x ? 1 : -1;
			}

			part = ++age / 8;
			x = Math.round(startX + (targetX - startX) * part);
			y = Math.round(startY + (targetY - startY) * part - 40 * Math.sin(Math.PI * part));
			if (part >= 1) {
				x = targetX;
				y = targetY;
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

	// Indoors

	// Something seen through a window. look is the light in the room.
	function atWindow(number, names, duration, speed, text, look) {
		return during(duration, function (part, age) {
			var spot = WINDOWS[number];

			room.style.left = spot.left + "px";
			room.style.height = spot.height + "px";
			room.style.display = "block";
			room.className = "mascot-window" + (look === "tv" ? (Math.floor(age / 3) % 2 ? " tv" : " tv low") : "") +
				(look === "dark" ? " dark" : "");
			inside.style.display = look === "dark" ? "none" : "block";
			if (names) {
				frame(inside, names[Math.floor(age / speed) % names.length]);
			}
			if (text) {
				emit(text, spot.left + 8, 180, age);
			}
		});
	}

	function leaveWindow() {
		return once(function () {
			room.style.display = "none";
			tidy();
		});
	}

	// What can be done in a room. Each gets the number of the window.
	var ROOMS = {
		hello: function (n) {
			return [atWindow(n, ["waveA", "waveB"], 20, 2)];
		},
		read: function (n) {
			return [atWindow(n, ["readA", "readA", "readA", "readB"], 72, 4)];
		},
		coffee: function (n) {
			return [atWindow(n, ["coffee", "coffee", "sip"], 54, 6, "\u00b0")];
		},
		cook: function (n) {
			return [atWindow(n, ["cookA", "cookB"], 56, 4, "\u00b0")];
		},
		dance: function (n) {
			return [atWindow(n, ["danceA", "danceB"], 56, 3, "\u266a")];
		},
		gym: function (n) {
			return [atWindow(n, ["liftA", "liftB"], 56, 5)];
		},
		tv: function (n) {
			return [atWindow(n, ["stand", "stand", "blink"], 70, 6, "", "tv")];
		},
		phone: function (n) {
			return [atWindow(n, ["phone", "phone", "phone", "blink"], 48, 5, "\u2665")];
		},
		spy: function (n) {
			return [atWindow(n, ["telescope"], 48, 4)];
		}
	};

	// Walk in through the door, do some things at the windows and come out again.
	function indoors(actions) {
		return [walk(DOOR), once(function () {
			element.style.display = "none";
		}), wait(6)].concat(actions, leaveWindow(), wait(8), once(function () {
			show("stand");
		}), play(["waveA", "waveB"], 8, 2));
	}

	function sleep() {
		var long = night() ? 400 : 100;

		return indoors([atWindow(0, ["stand", "blink"], 16, 4), atWindow(0, ["blink"], 10, 1),
			atWindow(0, null, long, 1, "Z", "dark"), atWindow(0, ["blink", "stand"], 14, 3)]);
	}

	// Two or three things in one or both rooms.
	function home() {
		var names = Object.keys(ROOMS);
		var actions = [];
		var count = between(2, 3);
		var i;

		for (i = 0; i < count; i++) {
			actions = actions.concat(ROOMS[pick(names)](between(0, 1)), leaveWindow(), wait(5));
		}

		return indoors(actions);
	}

	// Outdoors

	var ACTIVITIES = {
		stroll: function () {
			return [walk(between(LEFT, RIGHT)), play(["stand", "stand", "stand", "blink"], between(8, 24), 2)];
		},
		wave: function () {
			return [play(["waveA", "waveB"], 18, 2), play(["stand"], 6, 1)];
		},
		hop: function () {
			return [jump(x, GROUND), jump(x, GROUND), play(["waveA", "waveB"], 8, 2)];
		},
		home: home,
		sleep: sleep,
		// Look after the inverter with a wrench.
		// A doze in the open air, only on a fine day.
		nap: function () {
			return [walk(between(560, RIGHT)), during(night() ? 40 : 90, function (part, age) {
				facing = 1;
				show(Math.floor(age / 8) % 2 ? "sleepB" : "sleepA");
			}), play(["blink", "stand"], 10, 3)];
		},
		repair: function () {
			return [walk(268), play(["fixA", "fixB"], 30, 3), play(["waveA", "waveB"], 8, 2)];
		},
		// Up on the roof to wipe the panels.
		clean: function () {
			var actions = [walk(230), jump(280, ROOF)];
			var spot;

			for (spot = 320; spot <= 480; spot += 80) {
				actions.push(play(["wipeA", "wipeB"], 16, 2), walk(spot));
			}

			actions.push(play(["wipeA", "wipeB"], 16, 2), jump(560, GROUND));
			return actions;
		},
		// Carry a spark to the battery.
		charge: function () {
			return [walk(560), walk(302, ["boltA", "boltB"]), jump(302, GROUND), play(["waveA", "waveB"], 10, 2)];
		},
		sunbathe: function () {
			return [walk(between(560, RIGHT)), play(["shades"], 60, 1)];
		},
		water: function () {
			return [walk(556), play(["waterA", "waterB", "waterB", "waterB"], 40, 3), play(["stand", "blink"], 8, 4)];
		},
		exercise: function () {
			return [walk(between(560, RIGHT)), play(["liftA", "liftB"], 48, 5), play(["stand", "blink"], 8, 4)];
		},
		dance: function () {
			return [walk(between(150, RIGHT)), during(60, function (part, age) {
				facing = Math.floor(age / 12) % 2 ? -1 : 1;
				show(Math.floor(age / 3) % 2 ? "danceA" : "danceB");
				emit("\u266a", x + 14, y - 50, age);
			}), once(tidy)];
		},
		selfie: function () {
			return [walk(between(150, RIGHT)), play(["phone"], 14, 1), jump(x, GROUND), play(["phone"], 10, 1),
				during(24, function (part, age) {
					show("phone");
					emit("\u2665", x + 14, y - 50, age);
				}), once(tidy)];
		},
		// Run after a ball and kick it away.
		football: function () {
			var ball = 0;
			var actions = [once(function () {
				ball = x < 400 ? x + 90 : x - 90;
				showFriend("ball", ball, GROUND);
			})];

			function kick(target) {
				var start;

				actions.push(function () {
					var side = ball > x ? -1 : 1;

					x += STEP * 2 * -side;
					facing = -side;
					show(Math.floor(ticks / 2) % 2 ? "walkA" : "walkB");
					if (Math.abs(ball - x) > 34) {
						return false;
					}
					start = ball;
					return true;
				}, during(12, function (part) {
					ball = start + (target - start) * (part + 1 / 12);
					showFriend("ball", ball, GROUND - 46 * Math.abs(Math.sin(Math.PI * 2 * part)) * (1 - part));
					show("jump");
				}), play(["stand"], 3, 1));
			}

			kick(560);
			kick(200);
			kick(480);
			actions.push(once(tidy));
			return actions;
		},
		butterfly: function () {
			var from = x < 400 ? LEFT : RIGHT;
			var to = x < 400 ? RIGHT : LEFT;

			return [walk(from), during(130, function (part, age) {
				var ahead = from + (to - from) * part;

				showFriend(age % 2 ? "flyA" : "flyB", ahead + (to > from ? 50 : -50), 336 + 24 * Math.sin(age / 4));
				facing = to > from ? 1 : -1;
				x = Math.round(ahead);
				show(Math.floor(age / 2) % 2 ? "walkA" : "walkB");
			}), once(tidy), jump(to, GROUND)];
		},
		// A trip over the house.
		balloon: function () {
			var startX;

			return [walk(between(160, 240)), during(160, function (part) {
				startX = startX === undefined ? x : startX;
				x = Math.round(startX + 400 * part);
				y = Math.round(GROUND - 290 * Math.sin(Math.PI * part));
				facing = 1;
				show("balloon");
			}), once(function () {
				y = GROUND;
				show("stand");
			})];
		},
		stargaze: function () {
			return [walk(between(150, 220)), play(["telescope"], 30, 1), during(12, function (part) {
				showFriend("star", 96 + 200 * part, 52 + 90 * part);
				show("telescope");
			}), once(tidy), play(["telescope"], 16, 1), play(["waveA", "waveB"], 12, 2)];
		},
		// Only with snow.
		snowman: function () {
			var spot = between(150, 200);

			return [walk(spot + 56), once(function () {
				facing = -1;
			}), during(90, function (part, age) {
				showFriend("snow" + (1 + Math.floor(part * 3)), spot, GROUND);
				facing = -1;
				show(Math.floor(age / 3) % 2 ? "fixA" : "fixB");
			}), during(40, function (part, age) {
				facing = 1;
				show(Math.floor(age / 3) % 2 ? "waveA" : "waveB");
			}), walk(between(560, RIGHT)), once(tidy)];
		},
		// Only with rain.
		puddle: function () {
			var spot = between(160, 640);
			var actions = [walk(spot)];
			var i;

			for (i = 0; i < 4; i++) {
				actions.push(jump(spot, GROUND), once(function () {
					showFriend("splash", x, GROUND);
				}), wait(3), once(tidy));
			}

			return actions;
		},
		// Only in a storm: run home.
		storm: function () {
			return [jump(x, GROUND), walk(DOOR, null, STEP * 3), once(function () {
				element.style.display = "none";
			}), atWindow(1, ["blink", "stand"], 60, 2), leaveWindow(), once(function () {
				show("stand");
			})];
		}
	};

	// Some activities come up more often than others, depending on the time, the
	// weather and the readings.
	function choose() {
		var names;
		var name;

		if (night()) {
			names = ["sleep", "sleep", "sleep", "home", "home", "stroll", "repair", "dance"];
			// Stars only show through a fairly clear sky.
			if (/(sunny|clear-night|partlycloudy(-moon)?)\.svg$/.test(byId("weather-icon").getAttribute("src") || "")) {
				names.push("stargaze");
			}
		} else {
			names = ["stroll", "stroll", "wave", "home", "home", "sleep", "repair", "dance", "selfie", "exercise", "football"];
		}

		if (raining()) {
			names = ["home", "home", "home", "sleep", "stroll", "puddle", "puddle"];
		} else if (weather() === "snow") {
			names.push("snowman", "snowman", "snowman", "home", "home");
		} else if (!night()) {
			names.push("clean", "clean", "water", "butterfly", "balloon");
			if (parseInt(byId("solar-value").textContent, 10) > 1000) {
				names.push("sunbathe", "sunbathe", "sunbathe");
			}
		}

		if (!night() && fine()) {
			names.push("nap", "nap");
		}

		if (byId("battery-state").className === "state charging") {
			names.push("charge", "charge", "charge");
		}

		if (byId("grid-state").className === "state exporting") {
			names.push("hop", "hop");
		}

		if (storm()) {
			names = ["storm"];
		}

		// Avoid what was done lately.
		do {
			name = pick(names);
		} while (names.length > 4 && recent.indexOf(name) >= 0);

		if (forced) {
			name = ACTIVITIES[forced[1]] ? forced[1] : "home";
			// The name of a room: stay in that room.
			if (ROOMS[forced[1]]) {
				return indoors(ROOMS[forced[1]](0));
			}
		}

		recent = [name].concat(recent).slice(0, 3);
		return ACTIVITIES[name]();
	}

	// The flag is cut in vertical slices that bob by whole steps.
	var flag = byId("language-flag");
	var SLICE = 7;
	var slices = [];
	var drawn = "";

	function wave(phase) {
		var source = flag.getAttribute("src");
		var reach = weather() === "wind" ? 2 : 4;
		var i;

		if (source !== drawn) {
			drawn = source;
			for (i = 0; i < slices.length; i++) {
				slices[i].style.backgroundImage = "url(" + source + ")";
			}
		}

		// The side on the pole stays still, the free end moves the most.
		for (i = 1; i < slices.length; i++) {
			slices[i].style.webkitTransform = "translate3d(0, " +
				Math.round(Math.sin((phase - i) * Math.PI / 3) * Math.min(i, 4) / (reach / 2)) / (reach === 4 ? 2 : 1) + "px, 0)";
		}
	}

	function createFlag() {
		var i;
		var slice;

		for (i = 0; i < 6; i++) {
			slice = create("flag-slice", flag.parentNode);
			slice.style.left = 6 + i * SLICE + "px";
			slice.style.backgroundPosition = -i * SLICE + "px 0";
			slices.push(slice);
		}

		flag.style.visibility = "hidden";
	}

	createFlag();
	// The hat of the holiday, set by holidays.js.
	var HATS = { christmas: "hat", epiphany: "hat", newyear: "party", carnival: "party", halloween: "witch", easter: "bunny" };
	var worn = HATS[stage.parentNode.getAttribute("data-holiday")];

	if (worn) {
		frame(hat, worn);
	}
	hat.style.display = worn ? "block" : "none";
	stage.style.display = "block";
	queue = forced ? [] : [play(["waveA", "waveB"], 18, 2)];
	show("stand");

	window.setInterval(function () {
		if (!queue.length) {
			queue = choose();
		}

		if (queue[0]()) {
			queue.shift();
		}

		if (++ticks % 2 === 0) {
			wave(ticks / 2);
		}
	}, TICK_MS);
}());
