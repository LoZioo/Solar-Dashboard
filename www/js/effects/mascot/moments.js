/*
 * What the mascot does with some weather or at some hours of the day.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var GROUND = mascot.GROUND;
	var stage = mascot.stage;
	var create = mascot.create;
	var byId = mascot.byId;
	var between = mascot.between;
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

	var rainbow = create("rainbow", stage.parentNode);

	// Behind the house, not on the stage of the mascot.
	stage.parentNode.insertBefore(rainbow, byId("house"));

	ACTIVITIES.rainbow = function () {
		return [once(function () {
			rainbow.style.display = "block";
		}), walk(between(200, 600)), play(["stand", "stand", "blink"], 40, 4), play(["waveA", "waveB"], 16, 2),
		play(["phone"], 20, 1), once(function () {
			rainbow.style.display = "none";
		})];
	};

	ACTIVITIES.kite = function () {
		return [walk(between(150, 450)), during(110, function (part, age) {
			mascot.facing = 1;
			show("kitehold");
			// The bottom of the string meets the raised hand.
			showFriend("kite", mascot.x + 57 + Math.round(3 * Math.sin(age / 7)), mascot.y - 36 + Math.round(4 * Math.sin(age / 4)));
		}), once(tidy)];
	};

	ACTIVITIES.icecream = function () {
		return [walk(between(560, 660)), play(["ice1"], 20, 1), play(["ice2"], 20, 1), play(["ice3"], 20, 1),
			play(["waveA", "waveB"], 8, 2)];
	};

	ACTIVITIES.pool = function () {
		var spot = between(560, 640);

		return [once(function () {
			showFront("pool", spot, GROUND + 2);
		}), walk(spot - 40), jump(spot, GROUND), during(90, function (part, age) {
			mascot.facing = 1;
			show(Math.floor(age / 8) % 2 ? "swimA" : "swimB");
		}), jump(spot - 60, GROUND), once(tidy), play(["stand", "blink"], 8, 2)];
	};

	ACTIVITIES.barbecue = function () {
		var spot = between(150, 240);

		return [walk(spot), during(90, function (part, age) {
			mascot.facing = 1;
			showFriend(Math.floor(age / 3) % 2 ? "grillA" : "grillB", spot + 50, GROUND);
			show(Math.floor(age / 10) % 2 ? "cookA" : "cookB");
			emit("\u2022", spot + 46, GROUND - 34, age);
		}), once(tidy), play(["sip", "coffee"], 18, 4)];
	};

	ACTIVITIES.campfire = function () {
		var spot = between(560, 620);

		return [walk(spot), during(140, function (part, age) {
			mascot.facing = 1;
			showFriend(Math.floor(age / 3) % 2 ? "fireA" : "fireB", spot + 46, GROUND);
			show(part > 0.3 && part < 0.8 ? "sitB" : "sitA");
		}), once(tidy)];
	};

	ACTIVITIES.picnic = function () {
		var spot = between(560, 640);

		return [walk(spot), once(function () {
			showFront("blanket", spot, GROUND + 2);
		}), during(100, function (part, age) {
			mascot.facing = 1;
			show(Math.floor(age / 6) % 2 ? "eatA" : "eatB");
		}), once(tidy)];
	};
}());
