/*
 * The cat of the house. It lives its own life: it walks about, climbs, washes,
 * hunts and sleeps on the roofs, the pole, a tree and the lawn.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var once = mascot.once;
	var pick = mascot.pick;
	var between = mascot.between;
	var weather = mascot.weather;
	var storm = mascot.storm;
	var raining = mascot.raining;
	var night = mascot.night;
	var GROUND = mascot.GROUND;
	var ACTIVITIES = mascot.ACTIVITIES;

	var WALK = 4;
	var CLIMB = 3;
	// The frames of images/mascot/cat.svg.
	var FRAMES = ["walkA", "walkB", "sit", "sitTail", "lick", "lickB", "sleepA", "sleepB", "stretch", "crouch", "jump",
		"climbA", "climbB", "meow"];

	// Each way starts on the ground and lists how to get to the next point.
	var GARAGE = [["walk", 590, GROUND], ["climb", 578, 236], ["jump", 556, 224]];
	var LEDGE = GARAGE.concat([["walk", 474, 224], ["jump", 446, 238], ["walk", 356, 238]]);
	// Up from the garage, where no window is in the way.
	var EAVE = GARAGE.concat([["jump", 536, 164]]);
	var SPOTS = {
		garage: GARAGE.concat([["walk", 492, 224]]),
		ledge: LEDGE,
		eave: EAVE,
		ridge: EAVE.concat([["walk", 500, 82], ["walk", 462, 82]]),
		pole: [["walk", 611, GROUND], ["climb", 611, 104]],
		tree: [["walk", 682, GROUND], ["climb", 682, 268]],
		kennel: [["walk", 708, GROUND], ["jump", mascot.KENNEL_X, 322]],
		garden: [["walk", 190, GROUND], ["walk", 172, 376]],
		pinwheel: [["walk", 600, GROUND], ["walk", 622, 428]],
		feeder: [["walk", 270, GROUND], ["walk", 268, 428]],
		lawn: []
	};
	// Where it can nap, and where it likes to be when the sun is out.
	var SUNNY = ["garage", "ridge", "eave", "ledge", "garden", "lawn"];
	var HUNTING = ["lawn", "lawn", "pinwheel", "feeder"];

	var cat = mascot.pet("pet-cat", FRAMES);
	var spot = "lawn";
	var away = 0;

	function hold(frames, ticks, period, text, steady) {
		return cat.hold(frames, ticks, period, text, steady);
	}

	function walk(x, y) {
		return cat.move(x, y, WALK, ["walkA", "walkB"]);
	}

	function step(kind, x, y) {
		if (kind === "jump") {
			return cat.leap(x, y, "crouch", "jump");
		}
		return [kind === "climb" ? cat.move(x, y, CLIMB, ["climbA", "climbB"]) : walk(x, y)];
	}

	// From the spot down to the ground.
	function down() {
		var way = SPOTS[spot];
		var actions = [];
		var i;

		for (i = way.length - 1; i > 0; i--) {
			actions = actions.concat(step(way[i][0], way[i - 1][1], way[i - 1][2]));
		}
		return actions;
	}

	// lawnX: where to stop when the spot is the lawn.
	function up(name, lawnX) {
		var way = SPOTS[name];
		var actions = [];
		var i;

		for (i = 0; i < way.length; i++) {
			// The first point is on the ground, always reached on foot.
			actions = actions.concat(step(i ? way[i][0] : "walk", way[i][1], way[i][2]));
		}
		if (name === "lawn") {
			actions.push(walk(lawnX, GROUND));
		}
		return actions;
	}

	function bad() {
		return storm() || raining() || weather() === "snow";
	}

	function nap(ticks) {
		return [hold(["stretch"], 12, 12), hold(["sit"], 9, 9), hold(["sleepA", "sleepB"], ticks, 12, "z")];
	}

	function wash() {
		return [hold(["sit", "sitTail"], between(30, 60), 7), hold(["lick", "lickB"], between(30, 60), 4),
			hold(["sit"], 18, 18)];
	}

	function watch() {
		return [hold(["sit", "sit", "sit", "sitTail"], between(120, 300), 6)];
	}

	// Creep, wait and jump on something in the grass, from the point x, y.
	function pounce(x, y) {
		var side = x > 340 ? -1 : 1;

		return [hold(["sit", "sitTail"], 30, 7), once(function () {
			cat.facing = side;
		}), hold(["crouch"], between(18, 36), 1)].concat(cat.leap(x + 48 * side, y, "crouch", "jump"),
			hold(["lick", "lickB"], 36, 4));
	}

	function goTo(next, lawnX) {
		var actions = next === spot && next !== "lawn" ? [] : down().concat(up(next, lawnX));

		spot = next;
		return actions;
	}

	function choose() {
		var names = Object.keys(SPOTS).filter(function (name) {
			// The kennel comes with the puppy.
			return name !== spot && (name !== "kennel" || mascot.load("puppy", false));
		});
		var lawnX = between(140, 540);
		var next;
		var way;
		var rest;

		if (bad()) {
			// Under the roof until it clears up.
			next = "ledge";
			rest = nap(between(600, 1200));
		} else if (night()) {
			next = pick(names);
			rest = Math.random() < 0.7 ? nap(between(600, 1800)) : watch();
		} else {
			next = pick(names.concat(mascot.fine() ? SUNNY : []));
			if (HUNTING.indexOf(next) >= 0 && Math.random() < 0.6) {
				way = SPOTS[next];
				rest = way.length ? pounce(way[way.length - 1][1], way[way.length - 1][2]) : pounce(lawnX, GROUND);
			} else {
				rest = pick([nap(between(300, 900)), wash(), watch()]);
			}
		}

		cat.queue = goTo(next, lawnX).concat(rest);
	}

	function live() {
		if (away) {
			// Should the rescue be cut short, it comes home anyway.
			if (new Date().getTime() > away) {
				comeBack();
			}
			return;
		}
		// Rain does not wait for the end of a nap in the open.
		if (!cat.queue.length || bad() && spot !== "ledge" && cat.resting()) {
			cat.say("");
			choose();
		}
		cat.run();
	}

	function goAway() {
		away = new Date().getTime() + 120000;
		cat.hide();
	}

	// From the right edge, where the rescued cat has run off to.
	function comeBack() {
		away = 0;
		cat.x = 830;
		cat.y = GROUND;
		spot = "lawn";
		cat.queue = [];
	}

	// The rescue of visitors.js is about this cat: only one is around at a time.
	var rescue = ACTIVITIES.cat;

	ACTIVITIES.cat = function () {
		return [once(goAway)].concat(rescue(), once(comeBack));
	};

	// What dog.js can ask of it when the two play together.
	var waiting = null;

	mascot.petCat = {
		// Whether it is around, doing nothing in particular.
		free: function () {
			return !away && !bad() && cat.resting();
		},
		// Come down to the lawn and wait there, looking the given way.
		meet: function (x, facing) {
			cat.say("");
			waiting = hold(["sit", "sitTail"], 200, 7);
			cat.queue = goTo("lawn", x).concat(once(function () {
				cat.facing = facing;
			}), waiting);
		},
		ready: function () {
			return !away && cat.queue[0] === waiting;
		},
		cuddle: function () {
			cat.queue = [hold(["sit", "sitTail"], 60, 5, "\u2665", true), hold(["lick", "lickB"], 30, 4)];
		},
		nap: function (ticks) {
			cat.queue = nap(ticks);
		},
		// Off it goes, up the tree.
		flee: function () {
			cat.queue = goTo("tree").concat(hold(["sit", "sitTail"], 200, 7));
		}
	};

	var touchThing = mascot.touchThing;

	function greet() {
		var action = hold(["meow"], 15, 1, window.Dashboard.language() === "it" ? "Miao!" : "Meow!", true);

		action.meowing = true;
		return action;
	}

	mascot.touchThing = function (px, py) {
		if (!away && cat.touched(px, py)) {
			// Woken up it says something. On the move it takes no notice.
			if (cat.resting() && !cat.queue[0].meowing) {
				cat.queue.unshift(greet());
			}
			return true;
		}
		return touchThing(px, py);
	};

	new window.Image().src = "images/mascot/cat.svg";

	// It starts somewhere already, asleep.
	spot = pick(bad() ? ["ledge"] : SUNNY.slice(0, 4));
	cat.x = SPOTS[spot][SPOTS[spot].length - 1][1];
	cat.y = SPOTS[spot][SPOTS[spot].length - 1][2];
	cat.queue = nap(between(150, 450));
	window.setInterval(live, mascot.PET_TICK_MS);
}());
