/*
 * The hobbies of the mascot, on dry days.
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
	var between = mascot.between;
	var showSprite = mascot.showSprite;
	var showFriend = mascot.showFriend;
	var showFront = mascot.showFront;
	var show = mascot.show;
	var once = mascot.once;
	var during = mascot.during;
	var walk = mascot.walk;
	var play = mascot.play;
	var emit = mascot.emit;
	var tidy = mascot.tidy;
	var ACTIVITIES = mascot.ACTIVITIES;

	// The flower it plants stays on the lawn and grows from one day to the next.
	var FLOWER_X = 640;
	var flower = create("sprite", stage);
	var planted = 0;

	function flowerDays() {
		return Math.floor((new Date().getTime() - planted) / 86400000);
	}

	function showFlower() {
		if (planted) {
			showSprite(flower, "flower" + Math.max(0, Math.min(2, flowerDays())), FLOWER_X, GROUND);
		}
	}

	planted = Number(mascot.load("flower", 0)) || 0;
	showFlower();

	ACTIVITIES.flower = function () {
		return [walk(FLOWER_X - 44), once(function () {
			// After a week it has withered: plant a new one.
			if (!planted || flowerDays() > 7) {
				planted = new Date().getTime();
				mascot.save("flower", planted);
			}
		}), play(["fixA", "fixB"], 16, 3), once(showFlower), play(["waterA", "waterB", "waterB", "waterB"], 40, 3),
		play(["waveA", "waveB"], 10, 2)];
	};

	ACTIVITIES.mow = function () {
		function push(target) {
			var move = walk(target, null, 2);

			return function () {
				var done = move();

				showFront(Math.floor(mascot.ticks / 2) % 2 ? "mowerA" : "mowerB", mascot.x + 36 * mascot.facing, GROUND, mascot.facing < 0);
				return done;
			};
		}

		return [walk(150), push(590), push(300), once(tidy), play(["sweat"], 16, 1)];
	};

	ACTIVITIES.fish = function () {
		return [once(function () {
			showFriend("pond", 630, GROUND);
		}), walk(575), during(70, function (part, age) {
			mascot.facing = 1;
			show(Math.floor(age / 12) % 2 ? "rodB" : "rodA");
		}), play(["fish"], 24, 1), once(tidy), play(["waveA", "waveB"], 8, 2)];
	};

	ACTIVITIES.paint = function () {
		var spot = between(150, 260);

		return [walk(spot), during(100, function (part, age) {
			mascot.facing = 1;
			showFriend("easel" + Math.floor(part * 4), spot + 50, GROUND);
			show(Math.floor(age / 3) % 2 ? "paintA" : "paintB");
		}), play(["stand", "blink"], 16, 4), once(tidy)];
	};

	ACTIVITIES.guitar = function () {
		return [walk(between(560, 660)), during(72, function (part, age) {
			mascot.facing = 1;
			show(Math.floor(age / 3) % 2 ? "guitarA" : "guitarB");
			emit("\u266a", mascot.x + 18, mascot.y - 44, age);
		}), once(tidy)];
	};

	// A ride along the lawn and back, with a trick in the middle.
	ACTIVITIES.skate = function () {
		function ride(from, to) {
			return during(56, function (part) {
				var trick = part > 0.4 && part < 0.65;

				mascot.facing = to > from ? 1 : -1;
				mascot.x = Math.round(from + (to - from) * part);
				mascot.y = Math.round(GROUND - (trick ? 30 * Math.sin(Math.PI * (part - 0.4) * 4) : 0));
				show(trick ? "skatejump" : "skate");
			});
		}

		return [walk(150), ride(150, 650), ride(650, 250), once(function () {
			mascot.y = GROUND;
			show("stand");
		})];
	};

	ACTIVITIES.bike = function () {
		return [walk(150), walk(660, ["bikeA", "bikeB"], 5), walk(160, ["bikeA", "bikeB"], 5), play(["sweat"], 14, 1)];
	};

	ACTIVITIES.yoga = function () {
		return [walk(between(560, 650)), play(["yogaA"], 30, 1), play(["yogaB"], 50, 1), play(["yogaA"], 20, 1),
			play(["stand", "blink"], 8, 4)];
	};
}());
