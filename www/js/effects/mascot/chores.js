/*
 * A delivery by drone, a balloon in the sky, a hedgehog, the laundry and what
 * belongs to autumn and summer.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var GROUND = mascot.GROUND;
	var stage = mascot.stage;
	var between = mascot.between;
	var pick = mascot.pick;
	var create = mascot.create;
	var showFriend = mascot.showFriend;
	var showFront = mascot.showFront;
	var show = mascot.show;
	var once = mascot.once;
	var wait = mascot.wait;
	var during = mascot.during;
	var walk = mascot.walk;
	var play = mascot.play;
	var jump = mascot.jump;
	var emit = mascot.emit;
	var tidy = mascot.tidy;
	var hidePuffs = mascot.hidePuffs;
	var ACTIVITIES = mascot.ACTIVITIES;

	// The posts of the washing line, and where each piece hangs on it.
	var LINE_LEFT = 556;
	var PEGS = [8, 34, 60, 86];

	var line = create("washing-line", stage);
	var clothes = [];
	var i;

	// Behind the mascot.
	stage.insertBefore(line, stage.firstChild);
	for (i = 0; i < PEGS.length; i++) {
		clothes.push(create("cloth cloth-" + i, line));
		clothes[i].style.left = PEGS[i] + "px";
	}

	ACTIVITIES.drone = function () {
		var spot = between(250, 480);
		var drop = spot + 34;

		// The drone at a point, with the parcel under it while it carries one.
		function fly(x, y, age, loaded) {
			showFriend(age % 2 ? "droneA" : "droneB", x, y);
			if (loaded) {
				showFront("box", x, y + 16);
			}
		}

		return [walk(spot), once(function () {
			mascot.facing = 1;
			show("stand");
		}), during(40, function (part, age) {
			fly(840 + (drop - 840) * part, 80 + (GROUND - 96) * part, age, true);
		}), during(30, function (part, age) {
			fly(drop + 500 * part, GROUND - 16 - 340 * part, age, false);
			showFront("box", drop, GROUND);
			show(Math.floor(age / 3) % 2 ? "waveA" : "waveB");
		}), once(function () {
			tidy();
			showFront("box", drop, GROUND);
		}), play(["fixA", "fixB"], 18, 3), during(36, function (part, age) {
			showFront("boxopen", drop + 4, GROUND);
			show(Math.floor(age / 4) % 2 ? "jump" : "stand");
			emit(pick(["\u2605", "\u2665"]), drop + 8, GROUND - 44, age);
		}), once(tidy)];
	};

	// A balloon crosses the sky and somebody waves back.
	ACTIVITIES.airballoon = function () {
		var spot = between(150, 620);

		return [walk(spot), during(180, function (part, age) {
			var x = 850 - 900 * part;
			var near = Math.abs(x - mascot.x) < 260;

			showFriend("airballoon", x, 110 + 14 * Math.sin(age / 14));
			mascot.facing = x > mascot.x ? 1 : -1;
			show(near ? (Math.floor(age / 3) % 2 ? "waveA" : "waveB") : "stand");
		}), once(tidy)];
	};

	ACTIVITIES.hedgehog = function () {
		var spot = between(300, 500);

		return [walk(spot), during(200, function (part, age) {
			var x = 840 - 920 * part;

			// It stops to sniff in front of the mascot.
			if (part > 0.35 && part < 0.55) {
				x = spot + 56;
			} else if (part >= 0.55) {
				x = spot + 56 - (spot + 136) * (part - 0.55) / 0.45;
			} else {
				x = 840 - (784 - spot) * part / 0.35;
			}
			showFriend(Math.floor(age / 3) % 2 ? "hedgeA" : "hedgeB", x, GROUND + 4, true);
			mascot.facing = x > mascot.x ? 1 : -1;
			show("stand");
			if (part > 0.38 && part < 0.55) {
				emit("\u2665", mascot.x + 14, mascot.y - 46, age);
			} else {
				hidePuffs();
			}
		}), once(tidy)];
	};

	function hang(index, shown) {
		return once(function () {
			clothes[index].style.display = shown ? "block" : "none";
		});
	}

	// Hang it all out, wait for it to dry, take it in.
	ACTIVITIES.laundry = function () {
		var actions = [walk(LINE_LEFT - 10), once(function () {
			var j;

			for (j = 0; j < clothes.length; j++) {
				clothes[j].style.display = "none";
			}
			line.style.display = "block";
		})];
		var j;

		for (j = 0; j < PEGS.length; j++) {
			actions.push(walk(LINE_LEFT + PEGS[j] + 9), play(["wipeA", "wipeB"], 10, 2), hang(j, true));
		}
		actions.push(walk(LINE_LEFT - 24), play(["sip", "coffee", "coffee"], 90, 8));
		for (j = 0; j < PEGS.length; j++) {
			actions.push(walk(LINE_LEFT + PEGS[j] + 9), play(["wipeA", "wipeB"], 8, 2), hang(j, false));
		}

		return actions.concat(once(function () {
			line.style.display = "none";
		}), play(["harvest"], 12, 1));
	};

	// Rake the leaves into a heap, then jump into it.
	ACTIVITIES.rake = function () {
		var spot = between(200, 500);
		var heap = spot + 52;

		return [walk(spot), play(["rakeA", "rakeB"], 24, 3), once(function () {
			showFriend("heapA", heap, GROUND + 4);
		}), play(["rakeA", "rakeB"], 24, 3), once(function () {
			showFriend("heapB", heap, GROUND + 4);
		}), play(["sweat"], 12, 1), jump(heap, GROUND), once(function () {
			tidy();
			mascot.scatter(heap, GROUND - 20, "#d9822b", 14);
		}), play(["cupA"], 14, 1)];
	};

	ACTIVITIES.parasol = function () {
		var spot = between(560, 640);

		return [walk(spot), once(function () {
			showFriend("parasol", spot - 4, GROUND);
		}), wait(1), play(["sitA"], 50, 1), play(["shades"], 50, 1), play(["sitA", "sitB"], 30, 6), once(tidy)];
	};
}());
