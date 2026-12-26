/*
 * Little games and mishaps: bubbles, juggling, magic, a paper plane, a sneeze
 * and an angel in the snow.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var GROUND = mascot.GROUND;
	var between = mascot.between;
	var showFriend = mascot.showFriend;
	var show = mascot.show;
	var once = mascot.once;
	var during = mascot.during;
	var walk = mascot.walk;
	var play = mascot.play;
	var jump = mascot.jump;
	var emit = mascot.emit;
	var tidy = mascot.tidy;
	var hidePuffs = mascot.hidePuffs;
	var ACTIVITIES = mascot.ACTIVITIES;

	ACTIVITIES.bubbles = function () {
		return [walk(between(560, 660)), during(70, function (part, age) {
			mascot.facing = 1;
			show(Math.floor(age / 8) % 2 ? "bubbleB" : "bubbleA");
			emit("\u25cb", mascot.x + 24, mascot.y - 40, age);
		}), once(tidy)];
	};

	ACTIVITIES.juggle = function () {
		return [walk(between(150, 660)), play(["juggleA", "juggleB", "juggleC"], 60, 2), play(["dizzy"], 10, 1),
			play(["blink", "stand"], 8, 2)];
	};

	ACTIVITIES.magic = function () {
		return [walk(between(560, 640)), play(["magicA"], 24, 1), during(30, function (part, age) {
			mascot.facing = 1;
			show("magicB");
			emit("\u2726", mascot.x + 20, mascot.y - 40, age);
		}), once(tidy), play(["waveA", "waveB"], 12, 2)];
	};

	ACTIVITIES.airplane = function () {
		var spot = between(150, 250);

		return [walk(spot), play(["plane"], 14, 1), during(60, function (part, age) {
			showFriend("paperplane", spot + 30 + 420 * part, GROUND - 16 - 190 * Math.sin(Math.PI * part) + 14 * Math.sin(age / 4));
			show("waveA");
		}), once(tidy), play(["blink", "stand"], 8, 3)];
	};

	ACTIVITIES.sneeze = function () {
		return [play(["stand", "blink"], 12, 2), play(["yawnA"], 6, 1), during(10, function (part, age) {
			mascot.facing = 1;
			show("sneeze");
			emit("!", mascot.x + 16, mascot.y - 46, age);
		}), once(hidePuffs), jump(mascot.x, GROUND), play(["blink"], 10, 1)];
	};

	ACTIVITIES.angel = function () {
		return [walk(between(560, 660)), play(["angelA", "angelB"], 60, 4), play(["stand", "blink"], 8, 4)];
	};
}());
