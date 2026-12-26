/*
 * Who comes to see the mascot: the postman, a cat, another mascot and,
 * now and then, a flying saucer.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var GROUND = mascot.GROUND;
	var ROOF = mascot.ROOF;
	var between = mascot.between;
	var pick = mascot.pick;
	var showFriend = mascot.showFriend;
	var showFront = mascot.showFront;
	var show = mascot.show;
	var once = mascot.once;
	var during = mascot.during;
	var walk = mascot.walk;
	var play = mascot.play;
	var jump = mascot.jump;
	var emit = mascot.emit;
	var tidy = mascot.tidy;
	var ACTIVITIES = mascot.ACTIVITIES;

	// Someone walking from one place to another, drawn by the friend sprite.
	function arrive(frames, from, to, ticks) {
		return during(ticks, function (part, age) {
			showFriend(frames[Math.floor(age / 2) % frames.length], from + (to - from) * (part + 1 / ticks), GROUND, to < from);
		});
	}

	ACTIVITIES.mail = function () {
		var spot = between(250, 500);
		var gift = pick(["\u2665", "\u266a", "\u2605"]);

		return [walk(spot), once(function () {
			mascot.facing = 1;
			show("stand");
		}), arrive(["postA", "postB"], 840, spot + 60, 60), once(function () {
			showFront("box", spot + 28, GROUND);
		}), play(["waveA", "waveB"], 16, 2), arrive(["postA", "postB"], spot + 60, 840, 50), once(function () {
			tidy();
			showFront("box", spot + 28, GROUND);
		}), play(["fixA", "fixB"], 20, 3), during(40, function (part, age) {
			showFront("boxopen", spot + 34, GROUND);
			show(Math.floor(age / 4) % 2 ? "jump" : "stand");
			emit(gift, spot + 36, GROUND - 44, age);
		}), once(tidy)];
	};

	// Get the cat down from the roof.
	ACTIVITIES.cat = function () {
		return [once(function () {
			showFriend("catA", 450, ROOF, true);
		}), walk(230), jump(280, ROOF), walk(390), play(["waveA", "waveB"], 12, 2), during(14, function (part) {
			showFriend("catB", 450 + 110 * part, ROOF + (GROUND - ROOF) * part - 60 * Math.sin(Math.PI * part));
		}), jump(500, GROUND), during(36, function (part, age) {
			showFriend(age % 4 < 2 ? "catA" : "catB", 560 + 300 * part, GROUND);
			show("stand");
		}), once(tidy), play(["sweat"], 12, 1)];
	};

	ACTIVITIES.friend = function () {
		var spot = between(250, 500);

		return [walk(spot), once(function () {
			mascot.facing = 1;
			show("stand");
		}), arrive(["palA", "palB"], 840, spot + 64, 56), during(24, function (part, age) {
			showFriend(Math.floor(age / 3) % 2 ? "palW" : "palA", spot + 64, GROUND, true);
			show(Math.floor(age / 3) % 2 ? "waveA" : "waveB");
		}), during(60, function (part, age) {
			showFriend(Math.floor(age / 4) % 2 ? "palW" : "palB", spot + 64, GROUND, Math.floor(age / 12) % 2);
			show(Math.floor(age / 3) % 2 ? "danceA" : "danceB");
			emit("\u266a", spot + 28, GROUND - 50, age);
		}), once(tidy), arrive(["palA", "palB"], spot + 64, 840, 50), once(tidy), play(["waveA", "waveB"], 10, 2)];
	};

	// The saucer tries to take it away, then thinks better of it.
	ACTIVITIES.ufo = function () {
		var spot = between(180, 620);

		function hover(height) {
			showFront("ufo", spot, height);
		}

		return [walk(spot), during(24, function (part) {
			hover(60 + 270 * part);
			show(part < 0.5 ? "stand" : "blink");
		}), during(60, function (part) {
			var lift = Math.sin(Math.PI * part);

			hover(330);
			showFriend("beam", spot, 372);
			mascot.y = Math.round(GROUND - 46 * lift);
			show(lift > 0.2 ? "jump" : "stand");
		}), once(function () {
			mascot.y = GROUND;
			tidy();
		}), during(20, function (part) {
			hover(330 - 320 * part);
			show("dizzy");
		}), once(tidy), play(["dizzy"], 16, 1), play(["blink", "stand"], 8, 2)];
	};
}());
