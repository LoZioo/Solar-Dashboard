/*
 * Outdoor life: pedalling for the battery, a dinner by candlelight, the bird
 * feeder, sled and ice in the snow, a book on a bench, a lemonade stand and the
 * letters of the sweetheart.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var GROUND = mascot.GROUND;
	var stage = mascot.stage;
	var element = mascot.element;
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

	var rink = create("ice-rink", stage);
	var seat = create("park-bench", stage);

	// Behind the mascot.
	stage.insertBefore(rink, stage.firstChild);
	stage.insertBefore(seat, stage.firstChild);

	// Someone walking from one place to another.
	function arrive(name, from, to, ticks, feet) {
		return during(ticks, function (part, age) {
			showFriend(name + (Math.floor(age / 2) % 2 ? "A" : "B"), from + (to - from) * (part + 1 / ticks), feet || GROUND, to < from);
		});
	}

	// Pedal to put something back into an empty battery.
	ACTIVITIES.pedal = function () {
		return [walk(366), once(function () {
			showFront("trainer", 366, GROUND + 2);
		}), during(110, function (part, age) {
			mascot.facing = -1;
			show(Math.floor(age / (part < 0.7 ? 2 : 4)) % 2 ? "bikeA" : "bikeB");
			emit("\u26a1", 318, GROUND - 56, age);
		}), once(function () {
			tidy();
		}), play(["sweat"], 24, 1)];
	};

	// Nothing bought from the grid: a dinner by candlelight, for two.
	ACTIVITIES.dinner = function () {
		var spot = between(250, 500);

		return [walk(spot), once(function () {
			showFront("table", spot + 36, GROUND + 2);
		}), arrive("pink", 840, spot + 72, 56), during(120, function (part, age) {
			mascot.facing = 1;
			show(Math.floor(age / 14) % 2 ? "sitB" : "sitA");
			showFriend("pinkSit", spot + 72, GROUND, true);
			emit("\u2665", spot + 30, GROUND - 46, age);
		}), once(function () {
			hidePuffs();
		}), arrive("pink", spot + 72, 840, 50), once(tidy)];
	};

	// Seeds for the birds in winter.
	ACTIVITIES.feed = function () {
		var at = mascot.FEEDER.x;
		// The feeder stands on the lawn, below the ground line.
		var low = mascot.FEEDER.y;

		return [walk(at + 34), jump(at + 34, low + 4), play(["waterA", "waterB"], 20, 3), once(function () {
			mascot.save("fed", mascot.today());
			mascot.showFeeder();
		}), walk(at + 90), during(70, function (part, age) {
			var way = Math.min(1, part * 3);

			// Two birds come down and peck.
			showFriend(age % 8 < 4 ? "birdA" : "birdB", at - 140 + 130 * way, 60 + (low - 72) * way);
			showFront(age % 10 < 5 ? "birdB" : "birdA", at + 160 - 146 * way, 70 + (low - 84) * way, true);
			mascot.facing = -1;
			show(Math.floor(age / 10) % 2 ? "blink" : "stand");
		}), during(20, function (part, age) {
			showFriend(age % 2 ? "birdA" : "birdB", at - 10 - 200 * part, low - 12 - 300 * part, true);
			showFront(age % 2 ? "birdB" : "birdA", at + 14 + 220 * part, low - 14 - 300 * part);
		}), once(tidy), jump(null, GROUND)];
	};

	// Down the lawn on the sled, then pull it back.
	ACTIVITIES.sled = function () {
		return [walk(mascot.RIGHT), during(40, function (part) {
			mascot.x = Math.round(mascot.RIGHT - (mascot.RIGHT - 180) * part * part);
			mascot.facing = -1;
			show("sled");
		}), once(function () {
			mascot.x = 180;
			show("stand");
		}), jump(150, GROUND), play(["waveA", "waveB"], 16, 2)];
	};

	ACTIVITIES.icerink = function () {
		var middle = 340;

		return [walk(middle), once(function () {
			rink.style.display = "block";
		}), during(150, function (part, age) {
			var angle = age / 18;
			var spin = part > 0.7 && part < 0.82;

			mascot.x = Math.round(middle + 110 * Math.sin(angle));
			mascot.facing = spin ? (age % 4 < 2 ? 1 : -1) : (Math.cos(angle) > 0 ? 1 : -1);
			show(Math.floor(age / 6) % 2 ? "glideA" : "glideB");
		}), once(function () {
			show("stand");
		}), play(["cupA"], 14, 1), once(function () {
			rink.style.display = "none";
		})];
	};

	// A book on a bench, with a lantern when it gets dark.
	ACTIVITIES.bench = function () {
		var spot = between(560, 630);

		return [walk(spot), once(function () {
			seat.style.left = (spot - 34) + "px";
			seat.style.display = "block";
			if (mascot.night()) {
				showFront("lantern", spot + 40, GROUND);
			}
		}), wait(1), during(170, function (part, age) {
			mascot.facing = 1;
			show(age % 30 < 27 ? "bookA" : "bookB");
		}), once(function () {
			seat.style.display = "none";
			tidy();
		}), play(["yawnA", "stand"], 14, 7)];
	};

	// Lemonade for the friends who pass by.
	ACTIVITIES.lemonade = function () {
		var spot = between(280, 480);
		var actions = [walk(spot), once(function () {
			showFront("stall", spot, GROUND + 8);
		}), play(["waveA", "waveB"], 20, 2)];
		var names = ["green", "pink"];
		var i;

		function serve(name) {
			actions.push(arrive(name, 840, spot + 56, 52), during(30, function (part, age) {
				showFriend(name + "W", spot + 56, GROUND, true);
				show(age < 12 ? "sip" : "stand");
				emit(age < 12 ? "\u00b0" : "\u2665", spot + 30, GROUND - 46, age);
			}), once(hidePuffs), arrive(name, spot + 56, -60, 80), once(function () {
				mascot.friend.style.display = "none";
			}));
		}

		for (i = 0; i < names.length; i++) {
			serve(names[i]);
		}

		return actions.concat(once(tidy), play(["cupA"], 14, 1));
	};

	// The sweetheart leaves a letter in the mailbox.
	ACTIVITIES.letter = function () {
		var at = mascot.MAILBOX.x;
		var low = mascot.MAILBOX.y + 6;

		return [walk(360), arrive("pink", 840, at + 6, 30, low), play(["blink"], 10, 1), once(function () {
			mascot.showMailbox(true);
		}), arrive("pink", at + 6, 840, 30, low), once(tidy), play(["stand"], 8, 1), walk(at - 34),
			jump(at - 34, low), once(function () {
			mascot.showMailbox(false);
		}), during(60, function (part, age) {
			mascot.facing = 1;
			show("letter");
			emit("\u2665", mascot.x + 14, mascot.y - 50, age);
		}), once(hidePuffs), jump(null, GROUND), play(["blush"], 16, 1)];
	};
}());
