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

	var stage = mascot.stage;
	var create = mascot.create;
	var keep = mascot.keep;
	var once = mascot.once;
	var pick = mascot.pick;
	var between = mascot.between;
	var weather = mascot.weather;
	var storm = mascot.storm;
	var raining = mascot.raining;
	var night = mascot.night;
	var GROUND = mascot.GROUND;
	var ACTIVITIES = mascot.ACTIVITIES;

	var TICK_MS = 150;
	var SIZE = 72;
	var WALK = 5;
	var CLIMB = 4;
	var JUMP_TICKS = 7;
	// The frames of images/mascot/cat.svg.
	var FRAMES = ["walkA", "walkB", "sit", "sitTail", "lick", "lickB", "sleepA", "sleepB", "stretch", "crouch", "jump",
		"climbA", "climbB", "meow"];

	// Each way starts on the ground and lists how to get to the next point.
	var GARAGE = [["walk", 590, GROUND], ["climb", 578, 236], ["jump", 548, 224], ["walk", 492, 224]];
	var LEDGE = GARAGE.concat([["jump", 450, 238], ["walk", 356, 238]]);
	var EAVE = GARAGE.concat([["jump", 450, 238], ["jump", 462, 164], ["walk", 532, 164]]);
	var SPOTS = {
		garage: GARAGE,
		ledge: LEDGE,
		eave: EAVE,
		ridge: EAVE.concat([["walk", 500, 82], ["walk", 462, 82]]),
		pole: [["walk", 611, GROUND], ["climb", 611, 104]],
		tree: [["walk", 682, GROUND], ["climb", 682, 268]],
		kennel: [["walk", 712, GROUND], ["jump", 744, 322]],
		garden: [["walk", 190, GROUND], ["walk", 172, 376]],
		pinwheel: [["walk", 600, GROUND], ["walk", 622, 428]],
		feeder: [["walk", 270, GROUND], ["walk", 268, 428]],
		lawn: []
	};
	// Where it can nap, and where it likes to be when the sun is out.
	var SUNNY = ["garage", "ridge", "eave", "ledge", "garden", "lawn"];
	var HUNTING = ["lawn", "lawn", "pinwheel", "feeder"];

	var cat = keep();
	var bubble = create("bubble", stage);
	var x = 0;
	var y = GROUND;
	var facing = 1;
	var spot = "lawn";
	var queue = [];
	var away = 0;
	var shown = "";

	cat.className = "sprite pet-cat";
	bubble.style.display = "none";

	function show(name) {
		var left = Math.round(x - SIZE / 2);
		var top = Math.round(y - SIZE);
		var state = name + " " + left + " " + top + " " + facing;

		// Most of the time it does not move: leave the page alone.
		if (state === shown) {
			return;
		}
		shown = state;
		cat.style.display = "block";
		cat.style.backgroundPosition = -FRAMES.indexOf(name) * SIZE + "px 0";
		cat.style.webkitTransform = "translate3d(" + left + "px, " + top + "px, 0) scaleX(" + facing + ")";
	}

	function say(text) {
		bubble.style.display = text ? "block" : "none";
		if (text) {
			bubble.textContent = text;
			bubble.style.webkitTransform = "translate3d(" + Math.round(x - 14) + "px, " + Math.round(y - 62) + "px, 0)";
		}
	}

	// Walk or climb in a straight line.
	function move(tx, ty, pace, frames) {
		var age = 0;

		return function () {
			var dx = tx - x;
			var dy = ty - y;
			var distance = Math.sqrt(dx * dx + dy * dy);

			if (Math.abs(dx) > 1) {
				facing = dx > 0 ? 1 : -1;
			}
			if (distance <= pace) {
				x = tx;
				y = ty;
				show(frames[0]);
				return true;
			}
			x += dx * pace / distance;
			y += dy * pace / distance;
			show(frames[Math.floor(age++ / 2) % 2]);
			return false;
		};
	}

	function leap(tx, ty) {
		var age = 0;
		var fromX;
		var fromY;

		return function () {
			var part;

			if (age === 0) {
				fromX = x;
				fromY = y;
				if (tx !== fromX) {
					facing = tx > fromX ? 1 : -1;
				}
			}
			part = ++age / JUMP_TICKS;
			x = fromX + (tx - fromX) * part;
			y = fromY + (ty - fromY) * part - 30 * Math.sin(Math.PI * Math.min(1, part));
			show("jump");
			if (part >= 1) {
				x = tx;
				y = ty;
				return true;
			}
			return false;
		};
	}

	function step(kind, tx, ty) {
		if (kind === "jump") {
			return leap(tx, ty);
		}
		return kind === "climb" ? move(tx, ty, CLIMB, ["climbA", "climbB"]) : move(tx, ty, WALK, ["walkA", "walkB"]);
	}

	// Stay where it is, going through some frames.
	function hold(frames, ticks, period, text) {
		var age = 0;
		var action = function () {
			show(frames[Math.floor(age / period) % frames.length]);
			// The text comes and goes, as breathing does.
			say(text && Math.floor(age / 12) % 2 ? text : "");
			if (++age < ticks) {
				return false;
			}
			say("");
			return true;
		};

		action.resting = true;
		return action;
	}

	// From the spot down to the ground.
	function down() {
		var way = SPOTS[spot];
		var actions = [];
		var i;

		for (i = way.length - 1; i > 0; i--) {
			actions.push(step(way[i][0], way[i - 1][1], way[i - 1][2]));
		}
		return actions;
	}

	function up(name) {
		var way = SPOTS[name];
		var actions = [];
		var i;

		for (i = 0; i < way.length; i++) {
			// The first point is on the ground, always reached on foot.
			actions.push(step(i ? way[i][0] : "walk", way[i][1], way[i][2]));
		}
		if (name === "lawn") {
			actions.push(step("walk", between(140, 540), GROUND));
		}
		return actions;
	}

	function bad() {
		return storm() || raining() || weather() === "snow";
	}

	function nap(ticks) {
		return [hold(["stretch"], 8, 8), hold(["sit"], 6, 6), hold(["sleepA", "sleepB"], ticks, 8, "z")];
	}

	function wash() {
		return [hold(["sit", "sitTail"], between(20, 40), 5), hold(["lick", "lickB"], between(20, 40), 3),
			hold(["sit"], 12, 12)];
	}

	function watch() {
		return [hold(["sit", "sit", "sit", "sitTail"], between(80, 200), 4)];
	}

	// Creep, wait and jump on something in the grass.
	function pounce() {
		var side = x > 340 ? -1 : 1;

		return [hold(["sit", "sitTail"], 20, 5), once(function () {
			facing = side;
		}), hold(["crouch"], between(12, 24), 1), function () {
			queue.splice(1, 0, leap(x + 48 * side, y), hold(["crouch"], 8, 1), hold(["lick", "lickB"], 24, 3));
			return true;
		}];
	}

	function choose() {
		var names = Object.keys(SPOTS).filter(function (name) {
			// The kennel comes with the puppy.
			return name !== spot && (name !== "kennel" || mascot.load("puppy", false));
		});
		var next;
		var rest;

		if (bad()) {
			// Under the roof until it clears up.
			next = "ledge";
			rest = nap(between(400, 800));
		} else if (night()) {
			next = pick(names);
			rest = Math.random() < 0.7 ? nap(between(400, 1200)) : watch();
		} else if (HUNTING.indexOf(next = pick(names.concat(mascot.fine() ? SUNNY : []))) >= 0 && Math.random() < 0.6) {
			rest = pounce();
		} else {
			rest = pick([nap(between(200, 600)), wash(), watch()]);
		}

		queue = (next === spot ? [] : down().concat(up(next))).concat(rest);
		spot = next;
	}

	function live() {
		if (away) {
			// Should the rescue be cut short, it comes home anyway.
			if (new Date().getTime() > away) {
				comeBack();
			}
			return;
		}
		if (!queue.length) {
			choose();
		}
		// Rain does not wait for the end of a nap in the open.
		if (bad() && spot !== "ledge" && queue[0].resting) {
			say("");
			choose();
		}
		if (queue[0]()) {
			queue.shift();
		}
	}

	function goAway() {
		away = new Date().getTime() + 120000;
		cat.style.display = "none";
		say("");
		shown = "";
	}

	// From the right edge, where the rescued cat has run off to.
	function comeBack() {
		away = 0;
		x = 830;
		y = GROUND;
		spot = "lawn";
		queue = [];
	}

	// The rescue of visitors.js is about this cat: only one is around at a time.
	var rescue = ACTIVITIES.cat;

	ACTIVITIES.cat = function () {
		return [once(goAway)].concat(rescue(), once(comeBack));
	};

	function greet() {
		var meow = hold(["meow"], 10, 1);
		var text = window.Dashboard.language() === "it" ? "Miao!" : "Meow!";
		var action = function () {
			var done = meow();

			say(done ? "" : text);
			return done;
		};

		action.resting = true;
		action.meowing = true;
		return action;
	}

	var touchThing = mascot.touchThing;

	mascot.touchThing = function (px, py) {
		if (!away && cat.style.display === "block" && Math.abs(px - x) < 28 && py > y - 44 && py < y + 6) {
			// Woken up it says something. On the move it takes no notice.
			if (queue.length && queue[0].resting && !queue[0].meowing) {
				queue.unshift(greet());
			}
			return true;
		}
		return touchThing(px, py);
	};

	new window.Image().src = "images/mascot/cat.svg";

	// It starts somewhere already, asleep.
	spot = pick(bad() ? ["ledge"] : SUNNY.slice(0, 4));
	x = SPOTS[spot][SPOTS[spot].length - 1][1];
	y = SPOTS[spot][SPOTS[spot].length - 1][2];
	queue = nap(between(100, 300));
	window.setInterval(live, TICK_MS);
}());
