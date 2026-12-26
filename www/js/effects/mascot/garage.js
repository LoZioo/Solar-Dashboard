/*
 * The garage: the workshop inside it, the car and the motorcycle, to wash,
 * repair and take out for the shopping. Only the car is charged.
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
	var create = mascot.create;
	var show = mascot.show;
	var wait = mascot.wait;
	var once = mascot.once;
	var during = mascot.during;
	var walk = mascot.walk;
	var play = mascot.play;
	var jump = mascot.jump;
	var emit = mascot.emit;
	var hidePuffs = mascot.hidePuffs;
	var ACTIVITIES = mascot.ACTIVITIES;

	// The opening of the door in images/scene/house.svg.
	var DOOR_LEFT = 482;
	var DOOR_TOP = 266;
	var DOOR_HEIGHT = 68;
	var INSIDE_X = 520;
	// A vehicle comes out onto the lawn, in front of the garage.
	var CAR_X = 540;
	// The size of one frame of each vehicle.
	var SIZES = { car: [75, 42], moto: [81, 54] };
	var FRAMES = ["car", "driver", "hood"];

	var garage = create("garage", stage);
	var bench = create("bench", garage);
	var shutter = create("shutter", garage);
	var car = create("car", stage);

	var flipped = false;
	// The vehicle that is out: "car" or "moto".
	var vehicle = "car";

	// Behind the mascot and everything it holds.
	stage.insertBefore(car, stage.firstChild);
	stage.insertBefore(garage, car);

	function showCar(name, left, feet, flip) {
		car.style.display = "block";
		car.style.backgroundPosition = -FRAMES.indexOf(name) * SIZES[vehicle][0] + "px 0";
		car.style.webkitTransform = "translate3d(" + Math.round(left - SIZES[vehicle][0] / 2) + "px, " +
			Math.round(feet - SIZES[vehicle][1]) + "px, 0) scaleX(" + (flip ? -1 : 1) + ")";
	}

	// Roll the door up, or down again. What is inside shows while it is open.
	function door(open) {
		return during(10, function (part, age) {
			var up = (age + 1) / 10;

			garage.style.display = "block";
			shutter.style.height = Math.round(DOOR_HEIGHT - (DOOR_HEIGHT - 8) * (open ? up : 1 - up)) + "px";
			if (!open && age === 9) {
				garage.style.display = "none";
			}
		});
	}

	// Move the car from one place to another. Short moves in and out of the garage
	// do not turn it round: it reverses.
	function drive(name, fromX, fromFeet, toX, toFeet, ticks) {
		return during(ticks, function (part, age) {
			var way = part + 1 / ticks;

			if (age === 0 && Math.abs(toX - fromX) > 100) {
				flipped = toX < fromX;
			}
			showCar(name, fromX + (toX - fromX) * way, fromFeet + (toFeet - fromFeet) * way, flipped);
		});
	}

	// Out of the garage, do something with it, and back in. Without a choice, the
	// car or the motorcycle comes out at random.
	function withCar(actions, choice) {
		var inside = DOOR_TOP + DOOR_HEIGHT;

		return [once(function () {
			flipped = false;
			var wanted = window.Dashboard.preferences.get("vehicle");

			vehicle = choice || (wanted !== "random" ? wanted : Math.random() < 0.5 ? "car" : "moto");
			car.className = vehicle === "moto" ? "car moto" : "car";
		}), walk(440), door(true), drive("car", INSIDE_X, inside, CAR_X, GROUND + 4, 14)].concat(actions,
			drive("car", CAR_X, GROUND + 4, INSIDE_X, inside, 14), once(function () {
				car.style.display = "none";
			}), door(false));
	}

	// A touch on the garage: a vehicle shows up and says hello.
	ACTIVITIES.honk = function () {
		return withCar([during(20, function (part, age) {
			mascot.facing = 1;
			show(Math.floor(age / 3) % 2 ? "waveA" : "waveB");
			emit("\u266a", CAR_X + 20, GROUND - 40, age);
		}), once(hidePuffs)]);
	};

	ACTIVITIES.workshop = function () {
		return [walk(INSIDE_X - 8), door(true), once(function () {
			bench.style.display = "block";
		}), jump(INSIDE_X - 8, DOOR_TOP + DOOR_HEIGHT), during(80, function (part, age) {
			mascot.facing = 1;
			show(Math.floor(age / 3) % 2 ? "fixA" : "fixB");
			emit("\u2726", INSIDE_X + 14, DOOR_TOP + 38, age);
		}), once(hidePuffs), play(["cupA"], 16, 1), jump(INSIDE_X - 8, GROUND), once(function () {
			bench.style.display = "none";
		}), door(false)];
	};

	ACTIVITIES.carwash = function () {
		return withCar([walk(CAR_X + 50), during(70, function (part, age) {
			mascot.facing = -1;
			show(Math.floor(age / 3) % 2 ? "wipeA" : "wipeB");
			emit("\u25cb", CAR_X - 10, GROUND - 30, age);
		}), during(24, function (part, age) {
			show("stand");
			emit("\u2726", CAR_X - 14, GROUND - 34, age);
		}), once(hidePuffs)]);
	};

	ACTIVITIES.carfix = function () {
		return withCar([once(function () {
			showCar("hood", CAR_X, GROUND + 4);
		}), walk(CAR_X + 52), during(60, function (part, age) {
			mascot.facing = -1;
			show(Math.floor(age / 3) % 2 ? "fixA" : "fixB");
			emit("\u2022", CAR_X + 26, GROUND - 30, age);
		}), once(function () {
			hidePuffs();
			showCar("car", CAR_X, GROUND + 4);
		}), play(["sweat"], 14, 1)]);
	};

	// The electric car takes the energy that the house does not need.
	ACTIVITIES.carcharge = function () {
		return withCar([walk(CAR_X + 56), during(90, function (part, age) {
			mascot.facing = -1;
			show(Math.floor(age / 16) % 2 ? "sip" : "coffee");
			emit("\u26a1", CAR_X - 16, GROUND - 40, age);
		}), once(hidePuffs)], "car");
	};

	// A trip for the shopping.
	ACTIVITIES.trip = function () {
		return withCar([walk(CAR_X), once(function () {
			element.style.display = "none";
		}), wait(6), drive("driver", CAR_X, GROUND + 4, 880, GROUND + 4, 46), wait(70),
		drive("driver", 880, GROUND + 4, CAR_X, GROUND + 4, 46), once(function () {
			showCar("car", CAR_X, GROUND + 4, flipped);
			show("harvest");
		}), walk(mascot.DOOR, ["harvest", "harvest"])].concat(mascot.enter(), wait(12), mascot.leave()));
	};
}());
