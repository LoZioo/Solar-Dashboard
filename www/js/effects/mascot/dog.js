/*
 * The dog of the house, once the puppy of projects.js has arrived. It comes out
 * of its kennel now and then, plays on its own and with the cat, and goes back.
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
	var scatter = mascot.scatter;
	var showKennel = mascot.showKennel;
	var cat = mascot.petCat;
	var GROUND = mascot.GROUND;
	var KENNEL_X = mascot.KENNEL_X;
	var ACTIVITIES = mascot.ACTIVITIES;

	var WALK = 4;
	var RUN = 8;
	// The frames of images/mascot/dog.svg.
	var FRAMES = ["walkA", "walkB", "runA", "runB", "sit", "sitWag", "sleepA", "sleepB", "sniffA", "sniffB", "bark", "bow"];
	// Seconds in the kennel between one outing and the next.
	var HOME_MIN_S = 40;
	var HOME_MAX_S = 150;

	var dog = mascot.pet("pet-dog", FRAMES);
	var out = false;
	var hurrying = false;
	var away = 0;
	var next = 0;

	function woof() {
		return window.Dashboard.language() === "it" ? "Bau!" : "Woof!";
	}

	function bad() {
		return storm() || raining() || weather() === "snow";
	}

	function hold(frames, ticks, period, text, steady) {
		return dog.hold(frames, ticks, period, text, steady);
	}

	function walk(x, y) {
		return dog.move(x, y || GROUND, WALK, ["walkA", "walkB"]);
	}

	function run(x) {
		return dog.move(x, GROUND, RUN, ["runA", "runB"]);
	}

	function face(way) {
		return once(function () {
			dog.facing = way;
		});
	}

	function wag(ticks, text) {
		return hold(["sit", "sitWag"], ticks, 3, text, true);
	}

	function bark(ticks) {
		return hold(["bark", "walkA"], ticks, 4, woof(), true);
	}

	// Things it does on its own.
	function stroll() {
		return [walk(between(150, 640)), hold(["sniffA", "sniffB"], between(30, 60), 3)];
	}

	function rest() {
		return [walk(between(150, 640)), hold(["sit", "sit", "sitWag"], between(60, 120), 4)];
	}

	function doze() {
		return [walk(between(150, 640)), hold(["sit"], 10, 10), hold(["sleepA", "sleepB"], between(150, 300), 12, "z")];
	}

	// Digs a hole, with the earth flying behind.
	function dig() {
		var actions = [walk(between(150, 620))];
		var i;

		function throwEarth() {
			scatter(dog.x + 14 * dog.facing, dog.y - 6, "#8a5a3b", 4);
		}

		for (i = 0; i < 5; i++) {
			actions.push(once(throwEarth), hold(["sniffA", "sniffB"], 8, 2));
		}
		return actions.concat(wag(30));
	}

	function chaseTail() {
		var actions = [walk(between(200, 600))];
		var i;

		for (i = 0; i < 12; i++) {
			actions.push(face(i % 2 ? -1 : 1), hold([i % 2 ? "runA" : "runB"], 2, 1));
		}
		return actions.concat(hold(["sit"], 20, 20, "?", true));
	}

	function zoom() {
		return [run(between(150, 260)), run(between(520, 640)), run(between(280, 480)), wag(30)];
	}

	function greetMascot() {
		var near = mascot.element.style.display !== "none" && mascot.y === GROUND && mascot.idle();

		if (!near) {
			return rest();
		}
		return [run(mascot.x + (mascot.x > 400 ? -48 : 48)), once(function () {
			dog.facing = mascot.x > dog.x ? 1 : -1;
		}), wag(50, "\u2665")];
	}

	// With the cat: it calls it down, waits for it, and then they play.
	function withCat() {
		var meeting = between(200, 440);
		var waited = 0;

		function waitForCat() {
			dog.show(Math.floor(waited / 3) % 2 ? "sit" : "sitWag");
			return cat.ready() || ++waited > 180;
		}

		return [once(function () {
			if (cat.free()) {
				cat.meet(meeting, 1);
			}
		}), run(meeting + 46), face(-1), waitForCat, once(function () {
			var games = [cuddle, snooze, chase];

			// The cat had something better to do.
			if (cat.ready()) {
				dog.queue.splice.apply(dog.queue, [1, 0].concat(pick(games)()));
			}
		})];
	}

	function cuddle() {
		return [once(cat.cuddle), wag(60, "\u2665"), hold(["bow"], 20, 20), wag(20)];
	}

	function snooze() {
		var ticks = between(200, 400);

		return [once(function () {
			cat.nap(ticks);
		}), hold(["sit"], 20, 20), hold(["sleepA", "sleepB"], ticks, 12, "z")];
	}

	// All in good fun: the cat goes up the tree and the dog cheers from below.
	function chase() {
		return [hold(["bow"], 15, 15), bark(15), once(cat.flee), hold(["bow"], 8, 8), run(636), face(1), bark(30),
			wag(60), bark(20)];
	}

	function goHome() {
		return [walk(KENNEL_X - 24), walk(KENNEL_X, GROUND + 4), once(stayHome)];
	}

	function stayHome() {
		out = false;
		dog.hide();
		showKennel();
		next = new Date().getTime() + between(HOME_MIN_S, HOME_MAX_S) * 1000;
	}

	function comeOut(first) {
		var games = [stroll, stroll, rest, dig, chaseTail, zoom, greetMascot, doze];
		var actions = first || [];
		var i;

		out = true;
		hurrying = false;
		showKennel(true);
		dog.x = KENNEL_X;
		dog.y = GROUND + 4;
		dog.facing = -1;
		actions = actions.concat(walk(KENNEL_X - 40));
		for (i = between(1, 3); i > 0; i--) {
			actions = actions.concat(cat.free() && Math.random() < 0.45 ? withCat() : pick(games)());
		}
		dog.queue = actions.concat(goHome());
	}

	function live() {
		var now = new Date().getTime();

		if (away) {
			// Should the walk be cut short, it comes home anyway.
			if (now > away) {
				comeBack();
			}
			return;
		}
		if (!out) {
			// At night it mostly stays in.
			if (now >= next && mascot.load("puppy", false) && !bad()) {
				if (night() && Math.random() < 0.85) {
					next = now + HOME_MAX_S * 1000;
				} else {
					comeOut();
				}
			}
			return;
		}
		// Rain sends it straight back.
		if (bad() && !hurrying) {
			hurrying = true;
			dog.say("");
			dog.queue = [run(KENNEL_X), once(stayHome)];
		}
		dog.run();
	}

	// The walk of projects.js is with this dog: only one is around at a time.
	var walkTheDog = ACTIVITIES.dog;

	function goAway() {
		away = new Date().getTime() + 120000;
		out = false;
		dog.queue = [];
		dog.hide();
	}

	function comeBack() {
		away = 0;
		if (mascot.load("puppy", false)) {
			stayHome();
		}
	}

	ACTIVITIES.dog = function () {
		return [once(goAway)].concat(walkTheDog(), once(comeBack));
	};

	var touchThing = mascot.touchThing;

	function greet() {
		var action = hold(["bark", "sitWag"], 15, 3, woof(), true);

		action.barking = true;
		return action;
	}

	mascot.touchThing = function (x, y) {
		if (out && dog.touched(x, y)) {
			if (dog.resting() && !dog.queue[0].barking) {
				dog.queue.unshift(greet());
			}
			return true;
		}
		// A touch on the kennel calls it out.
		if (!out && !away && mascot.load("puppy", false) && Math.abs(x - KENNEL_X) < 30 && y > GROUND - 36 && y < GROUND + 10) {
			comeOut([walk(KENNEL_X - 24), greet()]);
			dog.say(woof());
			return true;
		}
		return touchThing(x, y);
	};

	new window.Image().src = "images/mascot/dog.svg";

	next = new Date().getTime() + between(15, 40) * 1000;
	window.setInterval(live, mascot.PET_TICK_MS);
}());
