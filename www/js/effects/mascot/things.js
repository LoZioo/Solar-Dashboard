/*
 * A touch on the things around: the sun or the moon, a cloud, a tree, the solar
 * panels, the garage and the lawn. Small effects with a timer that only runs
 * while something is moving.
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
	var show = mascot.show;
	var once = mascot.once;
	var walk = mascot.walk;
	var play = mascot.play;

	var TICK_MS = 100;
	// The scene is this far below the top of the background.
	var SCENE_TOP = 34;
	// Sun or moon of each background, in its coordinates.
	var SKY_LIGHTS = {
		day: [548, 36, "sun"], dawn: [195, 290, "sun"], morning: [178, 150, "sun"],
		sunset: [650, 268, "sun"], dusk: [184, 130, "moon"], night: [548, 40, "moon"]
	};
	// The trees of the background: middle and top of the crown, in the scene.
	var TREES = [[34, 240], [100, 236], [168, 276], [682, 230], [746, 236]];
	var LEAF_COLORS = { spring: "#f7a8c4", summer: "#6fb587", autumn: "#d9822b", winter: "#ffffff" };

	var particles = [];
	var timer = null;
	var busy = {};

	function place(element, x, y, extra) {
		element.style.webkitTransform = "translate3d(" + Math.round(x) + "px, " + Math.round(y) + "px, 0)" + (extra || "");
	}

	function step() {
		var i = particles.length;
		var p;

		while (i--) {
			p = particles[i];
			p.x += p.vx;
			p.y += p.vy;
			p.vy += p.fall;
			if (p.y > p.floor) {
				p.y = p.floor;
				p.vx = 0;
				p.vy = 0;
			}
			place(p.element, p.x, p.y);
			if (p.move) {
				p.move(p);
			}
			if (--p.life <= 0) {
				stage.removeChild(p.element);
				particles.splice(i, 1);
			}
		}

		if (!particles.length) {
			window.clearInterval(timer);
			timer = null;
		}
	}

	// Something that moves on its own for a while and then goes away.
	function spawn(className, x, y, vx, vy, fall, floor, life) {
		var p = { element: create(className, stage), x: x, y: y, vx: vx, vy: vy, fall: fall, floor: floor, life: life };

		place(p.element, x, y);
		particles.push(p);
		if (!timer) {
			timer = window.setInterval(step, TICK_MS);
		}
		return p;
	}

	// Leaves, petals or flakes thrown around a point.
	function scatter(x, y, color, count) {
		var i;
		var p;

		for (i = 0; i < count; i++) {
			p = spawn("bit", x + between(-24, 24), y + between(-18, 18), between(-3, 3), between(-2, 2), 0.35,
				Math.max(y, 330) + between(0, 22), between(18, 30));
			p.element.style.background = color;
		}
	}

	function label(text, x, y, life) {
		var p = spawn("bubble", x, y, 0, -0.6, 0, 999, life);

		p.element.textContent = text;
	}

	// Whether the mascot can stop what it is doing for a moment.
	function free() {
		return mascot.idle() && mascot.element.style.display !== "none" && mascot.y === GROUND;
	}

	// Once until the effect is over.
	function ready(name, seconds) {
		var now = new Date().getTime();

		if (busy[name] > now) {
			return false;
		}
		busy[name] = now + seconds * 1000;
		return true;
	}

	function theme() {
		var found = /theme-([a-z]+)/.exec(document.body.className);

		return found ? found[1] : "day";
	}

	function touchSkyLight(x, y) {
		var light = SKY_LIGHTS[theme()];
		var data = stage.parentNode.getAttribute("data-sky") || "";
		var face;

		if (!/^(|clear|partly)$/.test(data) || Math.abs(x - light[0]) > 40 || Math.abs(y - (light[1] - SCENE_TOP)) > 40) {
			return false;
		}

		if (!ready("light", 3)) {
			return true;
		}

		if (light[2] === "sun") {
			face = spawn("sun-face", light[0] - 24, light[1] - SCENE_TOP - 24, 0, 0, 0, 999, 24);
			create("wink", face.element);
			if (free()) {
				mascot.interrupt([play(["shades"], 24, 1)]);
			}
		} else {
			spawn("falling-star", light[0] - 30, light[1] - SCENE_TOP + 10, -18, 6, 0, 999, 14);
			if (free()) {
				mascot.interrupt([play(["jump", "stand"], 12, 3)]);
			}
		}
		return true;
	}

	// It rains, or snows, under the cloud alone.
	function touchCloud(x, y) {
		var clouds = stage.parentNode.querySelectorAll(".cloud");
		var origin = stage.getBoundingClientRect();
		var snow = byId("sky").getAttribute("data-effect") === "snow";
		var box;
		var left;
		var top;
		var i;
		var j;

		for (i = 0; i < clouds.length; i++) {
			box = clouds[i].getBoundingClientRect();
			left = box.left - origin.left;
			top = box.top - origin.top;
			if (box.width && x > left && x < left + box.width && y > top && y < top + box.height) {
				if (ready("cloud", 2)) {
					for (j = 0; j < 14; j++) {
						spawn(snow ? "bit" : "drop", left + between(8, Math.round(box.width) - 8), top + box.height - between(0, 30),
							0, snow ? 3 : 9, 0, 999, between(8, 20));
					}
				}
				return true;
			}
		}
		return false;
	}

	function squirrel(x) {
		var way = x < 400 ? 1 : -1;
		var p = spawn("sprite", x - 36, GROUND - 72, 9 * way, 0, 0, 999, 34);

		p.move = function (moving) {
			mascot.showSprite(moving.element, moving.life % 4 < 2 ? "squirrelA" : "squirrelB", moving.x + 36, GROUND, way < 0);
		};
		p.move(p);
	}

	function touchTree(x, y) {
		var i;
		var luck;

		for (i = 0; i < TREES.length; i++) {
			if (Math.abs(x - TREES[i][0]) < 30 && y > TREES[i][1] && y < 340) {
				if (ready("tree", 3)) {
					scatter(TREES[i][0], TREES[i][1] + 36, LEAF_COLORS[window.SEASON] || LEAF_COLORS.summer, 12);
					luck = Math.random();
					if (luck < 0.25) {
						squirrel(TREES[i][0]);
					} else if (luck < 0.5 && /summer|autumn/.test(window.SEASON)) {
						spawn("apple", TREES[i][0] + between(-14, 14), TREES[i][1] + 40, 0, 0, 1.2, 332, 36);
					}
					if (free()) {
						mascot.facing = TREES[i][0] > mascot.x ? 1 : -1;
						mascot.interrupt([play(["blink", "stand"], 16, 4)]);
					}
				}
				return true;
			}
		}
		return false;
	}

	// The panels glitter and tell what they are making.
	function touchPanels(x, y) {
		var i;

		if (x < 260 || x > 550 || y < 92 || y > 154) {
			return false;
		}

		if (ready("panels", 3)) {
			for (i = 0; i < 6; i++) {
				spawn("sparkle", between(290, 500), between(96, 136), 0, -0.4, 0, 999, between(10, 22)).element.textContent = "\u2726";
			}
			label("\u2600 " + byId("solar-value").textContent, 372, 88, 28);
		}
		return true;
	}

	function touchGarage(x, y) {
		if (x < 478 || x > 584 || y < 262 || y > 372) {
			return false;
		}

		if (ready("garage", 4)) {
			if (free()) {
				mascot.interrupt(mascot.ACTIVITIES.honk());
			} else {
				label("Beep!", 500, 250, 14);
			}
		}
		return true;
	}

	function touchLawn(x, y) {
		var target;

		if (y < 342 || y > 440) {
			return false;
		}

		if (free()) {
			target = Math.max(mascot.LEFT, Math.min(mascot.RIGHT, Math.round(x)));
			if (Math.abs(target - mascot.x) > 12) {
				mascot.interrupt([walk(target, null, 9), once(function () {
					mascot.facing = 1;
					show("stand");
				}), play(["waveA", "waveB"], 10, 2)]);
			}
		}
		return true;
	}

	mascot.scatter = scatter;
	// A point of the scene: true when there was something to touch.
	mascot.touchThing = function (x, y) {
		return touchPanels(x, y) || touchGarage(x, y) || touchSkyLight(x, y) || touchTree(x, y) || touchCloud(x, y) || touchLawn(x, y);
	};
}());
