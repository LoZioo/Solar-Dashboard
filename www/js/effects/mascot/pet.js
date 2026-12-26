/*
 * What the animals of the house share: a sprite with its own queue of actions,
 * to walk, climb, jump and stay somewhere, apart from what the mascot does.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var SIZE = 72;

	mascot.PET_TICK_MS = 100;

	// frames are the names of the sprite sheet of the animal, in order.
	mascot.pet = function (className, frames) {
		var sprite = mascot.keep();
		var bubble = mascot.create("bubble", mascot.stage);
		var shown = "";
		var pet = { x: 0, y: mascot.GROUND, facing: 1, queue: [] };

		sprite.className = "sprite " + className;
		bubble.style.display = "none";

		// tilt is in degrees, positive to point the nose down.
		pet.show = function (name, tilt) {
			var left = Math.round(pet.x - SIZE / 2);
			var top = Math.round(pet.y - SIZE);
			var state = name + " " + left + " " + top + " " + pet.facing + " " + (tilt || 0);

			// Most of the time it does not move: leave the page alone.
			if (state === shown) {
				return;
			}
			shown = state;
			sprite.style.display = "block";
			sprite.style.backgroundPosition = -frames.indexOf(name) * SIZE + "px 0";
			sprite.style.webkitTransform = "translate3d(" + left + "px, " + top + "px, 0) scaleX(" + pet.facing + ")" +
				(tilt ? " rotate(" + tilt + "deg)" : "");
		};

		pet.say = function (text) {
			bubble.style.display = text ? "block" : "none";
			if (text) {
				bubble.textContent = text;
				bubble.style.webkitTransform = "translate3d(" + Math.round(pet.x - 14) + "px, " + Math.round(pet.y - 62) + "px, 0)";
			}
		};

		pet.hide = function () {
			sprite.style.display = "none";
			pet.say("");
			shown = "";
		};

		pet.visible = function () {
			return sprite.style.display === "block";
		};

		pet.touched = function (x, y) {
			return pet.visible() && Math.abs(x - pet.x) < 28 && y > pet.y - 44 && y < pet.y + 6;
		};

		// Whether it is staying somewhere, so that it can be distracted.
		pet.resting = function () {
			return pet.queue.length > 0 && pet.queue[0].resting === true;
		};

		// Walk or climb in a straight line, alternating two frames.
		pet.move = function (tx, ty, pace, names) {
			var age = 0;

			return function () {
				var dx = tx - pet.x;
				var dy = ty - pet.y;
				var distance = Math.sqrt(dx * dx + dy * dy);

				if (Math.abs(dx) > 1) {
					pet.facing = dx > 0 ? 1 : -1;
				}
				if (distance <= pace) {
					pet.x = tx;
					pet.y = ty;
					pet.show(names[0]);
					return true;
				}
				pet.x += dx * pace / distance;
				pet.y += dy * pace / distance;
				pet.show(names[Math.floor(age++ / 2) % 2]);
				return false;
			};
		};

		// Stay, going through some frames. The text comes and goes unless steady.
		pet.hold = function (names, ticks, period, text, steady) {
			var age = 0;
			var action = function () {
				pet.show(names[Math.floor(age / period) % names.length]);
				pet.say(text && (steady || Math.floor(age / 18) % 2) ? text : "");
				if (++age < ticks) {
					return false;
				}
				pet.say("");
				return true;
			};

			action.resting = true;
			return action;
		};

		// Get ready, fly along an arc that lands from above, and settle.
		pet.leap = function (tx, ty, ready, air) {
			var age = 0;
			var ticks;
			var height;
			var fromX;
			var fromY;

			function fly() {
				var part;
				var rise;

				if (age === 0) {
					fromX = pet.x;
					fromY = pet.y;
					if (tx !== fromX) {
						pet.facing = tx > fromX ? 1 : -1;
					}
					// Long and high jumps take longer.
					ticks = Math.max(4, Math.min(9, Math.round((Math.abs(tx - fromX) + Math.abs(ty - fromY)) / 12)));
					height = 8 + Math.abs(ty - fromY) * 0.25 + Math.abs(tx - fromX) * 0.15;
				}
				part = ++age / ticks;
				if (part >= 1) {
					pet.x = tx;
					pet.y = ty;
					pet.show(ready);
					return true;
				}
				pet.x = fromX + (tx - fromX) * part;
				pet.y = fromY + (ty - fromY) * part - height * Math.sin(Math.PI * part);
				// The body follows the flight.
				rise = ty - fromY - height * Math.PI * Math.cos(Math.PI * part);
				pet.show(air, Math.max(-50, Math.min(40, Math.round(Math.atan2(rise, Math.abs(tx - fromX) + 20) * 180 / Math.PI))));
				return false;
			}

			return [pet.hold([ready], 4, 1), fly, pet.hold([ready], 3, 1)];
		};

		pet.run = function () {
			if (pet.queue.length && pet.queue[0]()) {
				pet.queue.shift();
			}
		};

		return pet;
	};
}());
