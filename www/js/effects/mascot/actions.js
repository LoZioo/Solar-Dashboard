/*
 * The stage of the mascot and the basic actions its activities are made of.
 * Positions are in the pixels of the 800 x 380 scene. ES5 only.
 */

(function () {
	"use strict";

	var config = window.DASHBOARD_CONFIG;

	// Without window.Mascot the other files of the mascot do nothing.
	if (!config || !window.Dashboard.preferences.mascot()) {
		return;
	}

	var SIZE = 72;
	// Where the feet are on the ground and on the lower edge of the panels.
	var GROUND = 366;
	var ROOF = 154;
	var STEP = 4;
	var LEFT = 130;
	var RIGHT = 670;
	// At this temperature or below the mascot shivers outside.
	var COLD = 5;
	// The door of the house, and the glass of the two upper windows.
	var DOOR = 411;
	var WINDOWS = [{ left: 400, height: 40 }, { left: 466, height: 34 }];
	// The order of the frames in images/mascot/clawd.svg.
	var NAMES = ("stand walkA walkB blink waveA waveB jump sleepA sleepB coffee sip wipeA wipeB fixA fixB " +
		"shelter shelterA shelterB shades boltA boltB telescope readA readB waterA waterB balloon flyA flyB " +
		"star hat danceA danceB cookA cookB liftA liftB phone snow1 snow2 snow3 ball splash witch party bunny").split(" ");
	// The frames of images/mascot/extras.svg, ten on each row.
	var EXTRAS = ("yawnA yawnB cupA cupB sweat packet egg1 egg2 postA postB box boxopen " +
		"mowerA mowerB flower0 flower1 flower2 pond rodA rodB fish easel0 easel1 easel2 " +
		"easel3 paintA paintB guitarA guitarB skate skatejump bikeA bikeB yogaA yogaB dogA " +
		"dogB catA catB kitehold kite ice1 ice2 ice3 pool swimA swimB grillA " +
		"grillB fireA fireB sitA sitB blanket eatA eatB ufo beam dizzy palA " +
		"palB palW back blush clockA clockB pajamas lampsA lampsB soil sprouts plants " +
		"tomatoes harvest kennel kenneldog tree1 tree2 tree3 tree4 recflag medalA medalB pinkA " +
		"pinkB pinkW pinkSit greenA greenB greenW giveA giveB bubbleA bubbleB juggleA juggleB " +
		"juggleC magicA magicB plane paperplane sneeze angelA angelB snowball broomA broomB airballoon droneA droneB " +
		"hedgeA hedgeB squirrelA squirrelB rakeA rakeB heapA heapB parasol owlA owlB snailA snailB frogA frogB " +
		"nestA nestB chickA chickB birdA birdB feeder feederfull sled glideA glideB bookA bookB lantern stall " +
		"mailbox mailflag letter trainer table").split(" ");

	function create(className, parent) {
		var created = document.createElement("span");

		created.className = className;
		parent.appendChild(created);
		return created;
	}

	var stage = document.getElementById("mascot");
	// The front door while somebody goes through it, behind the mascot.
	var door = create("front-door", stage);
	var leaf = create("door-leaf", door);
	// A butterfly, a ball, a snowman and so on, behind the mascot.
	var friend = create("sprite", stage);
	var element = create("sprite", stage);
	var hat = create("sprite", element);
	// A lawn mower, a pool and so on, in front of the mascot.
	var front = create("sprite", stage);
	// Sunday clothes, over the mascot and under the hat.
	var pajamas = create("sprite", element);
	element.insertBefore(pajamas, hat);
	// The mascot seen through a window, and what leaves the window.
	var room = create("mascot-window", stage);
	var inside = create("sprite", room);
	var puffs = [create("puff", stage), create("puff", stage), create("puff", stage)];
	var mascot = { x: 420, y: GROUND, facing: 1, ticks: 0 };

	function byId(id) {
		return document.getElementById(id);
	}

	function weather() {
		return byId("sky").getAttribute("data-effect") || "";
	}

	function storm() {
		return /lightning/.test(byId("weather-icon").getAttribute("src") || "");
	}

	function raining() {
		return /rainy|pouring/.test(byId("weather-icon").getAttribute("src") || "") && weather() !== "snow";
	}

	function fine() {
		return /(sunny|partlycloudy)\.svg$/.test(byId("weather-icon").getAttribute("src") || "") && !(degrees() <= COLD);
	}

	function degrees() {
		return parseInt(byId("weather-temperature").textContent, 10);
	}

	function night() {
		return document.body.className.indexOf("theme-night") >= 0;
	}

	function between(from, to) {
		return Math.round(from + Math.random() * (to - from));
	}

	function pick(list) {
		return list[between(0, list.length - 1)];
	}

	function frame(target, name) {
		var extra = EXTRAS.indexOf(name);

		target.style.backgroundImage = extra < 0 ? "" : "url(images/mascot/extras.svg)";
		target.style.backgroundPosition = extra < 0 ? -NAMES.indexOf(name) * SIZE + "px 0" :
			-(extra % 10) * SIZE + "px " + -Math.floor(extra / 10) * SIZE + "px";
	}

	function place(target, left, top, scale) {
		target.style.webkitTransform = "translate3d(" + Math.round(left) + "px, " + Math.round(top) + "px, 0) scaleX(" + scale + ")";
	}

	// Show another sprite with its feet at the given point, mirrored when flip is true.
	function showSprite(target, name, left, feet, flip) {
		target.style.display = "block";
		frame(target, name);
		place(target, left - SIZE / 2, feet - SIZE, flip ? -1 : 1);
	}

	// Behind the mascot.
	function showFriend(name, left, feet, flip) {
		showSprite(friend, name, left, feet, flip);
	}

	// In front of the mascot.
	function showFront(name, left, feet, flip) {
		showSprite(front, name, left, feet, flip);
	}

	function show(name) {
		var shiver = 0;

		if (mascot.y === GROUND) {
			// The umbrella is only needed out in the rain.
			if (raining()) {
				name = { stand: "shelter", blink: "shelter", walkA: "shelterA", walkB: "shelterB" }[name] || name;
			}

			if (degrees() <= COLD && (name === "stand" || name === "shelter")) {
				shiver = mascot.ticks % 2 ? 1 : -1;
			}
		}

		element.style.display = "block";
		frame(element, name);
		place(element, mascot.x - SIZE / 2 + shiver, mascot.y - SIZE, mascot.facing);
		// The hat would not follow these poses.
		hat.style.visibility = /^(cook|dance|yoga|sit|yawn|skate|bike|swim|cup|fish|dizzy)/.test(name) ? "hidden" : "";
		pajamas.style.visibility = /^(yoga|sit|yawnB|skate|bike|swim|pool)/.test(name) || name === "jump" && mascot.y !== GROUND ? "hidden" : "";
	}

	// Actions

	function wait(duration) {
		var age = 0;

		return function () {
			return ++age >= duration;
		};
	}

	function once(action) {
		return function () {
			action();
			return true;
		};
	}

	// Call step on every tick with the elapsed fraction and mascot.ticks.
	function during(duration, step) {
		var age = 0;

		return function () {
			step(age / duration, age);
			return ++age >= duration;
		};
	}

	function walk(target, names, speed) {
		var age = 0;
		var pace = speed || STEP;

		return function () {
			var distance = target - mascot.x;

			if (Math.abs(distance) <= pace) {
				mascot.x = target;
				show("stand");
				return true;
			}

			mascot.facing = distance > 0 ? 1 : -1;
			mascot.x += pace * mascot.facing;
			show((names || ["walkA", "walkB"])[Math.floor(age++ / 2) % 2]);
			return false;
		};
	}

	// Alternate some frames, for a number of mascot.ticks.
	function play(names, duration, speed) {
		return during(duration, function (part, age) {
			mascot.facing = 1;
			show(names[Math.floor(age / speed) % names.length]);
		});
	}

	// A hop along an arc to another place. targetX null: hop where it is.
	function jump(targetX, targetY) {
		var age = 0;
		var startX;
		var startY;

		return function () {
			var part;

			if (age === 0) {
				startX = mascot.x;
				startY = mascot.y;
				if (targetX === null) {
					targetX = startX;
				}
				mascot.facing = targetX >= mascot.x ? 1 : -1;
			}

			part = ++age / 8;
			mascot.x = Math.round(startX + (targetX - startX) * part);
			mascot.y = Math.round(startY + (targetY - startY) * part - 40 * Math.sin(Math.PI * part));
			if (part >= 1) {
				mascot.x = targetX;
				mascot.y = targetY;
			}
			show(part < 1 ? "jump" : "stand");
			return part >= 1;
		};
	}

	// The front door swings, and the mascot goes through it: a few steps up from
	// the lawn, smaller as it gets further.

	// Where its feet are on the threshold, and how long each part takes.
	var THRESHOLD = 334;
	var SWING = 5;
	var STEPS = 7;

	function swing(open) {
		return during(SWING, function (part, age) {
			var way = (age + 1) / SWING;

			door.style.display = "block";
			leaf.style.webkitTransform = "scaleX(" + (1 - 0.8 * (open ? way : 1 - way)).toFixed(2) + ")";
			if (!open && age === SWING - 1) {
				door.style.display = "none";
			}
		});
	}

	// depth goes from 0, on the lawn, to 1, inside.
	function atDepth(depth, age) {
		mascot.x = DOOR;
		mascot.y = Math.round(GROUND - (GROUND - THRESHOLD) * depth);
		show(age % 4 < 2 ? "walkA" : "walkB");
		element.style.webkitTransform += " scale(" + (1 - 0.25 * depth).toFixed(2) + ")";
		element.style.opacity = depth > 0.8 ? "0.6" : "";
	}

	// Actions for a mascot standing in front of the door.
	function enter() {
		return [swing(true), during(STEPS, function (part, age) {
			atDepth((age + 1) / STEPS, age);
		}), once(function () {
			element.style.display = "none";
			element.style.opacity = "";
			mascot.y = GROUND;
		}), swing(false)];
	}

	// Actions that bring it out again, onto the lawn.
	function leave() {
		return [swing(true), during(STEPS, function (part, age) {
			atDepth(1 - (age + 1) / STEPS, age);
		}), once(function () {
			show("stand");
		}), swing(false)];
	}

	// Small texts rising from a point: Zs, music notes, steam, hearts.
	function emit(text, left, top, age) {
		var i;
		var part;

		for (i = 0; i < puffs.length; i++) {
			part = ((age + i * 8) % 24) / 24;
			puffs[i].textContent = text;
			puffs[i].style.display = age >= i * 4 ? "block" : "none";
			puffs[i].style.fontSize = Math.round(11 + part * 12) + "px";
			puffs[i].style.opacity = (1 - part).toFixed(2);
			place(puffs[i], left + part * 30, top - part * 55, 1);
		}
	}

	function hidePuffs() {
		var i;

		for (i = 0; i < puffs.length; i++) {
			puffs[i].style.display = "none";
		}
	}

	function tidy() {
		friend.style.display = "none";
		front.style.display = "none";
		hidePuffs();
	}

	// What the mascot remembers when the page is loaded again.
	function load(key, fallback) {
		try {
			return JSON.parse(window.localStorage.getItem("mascot-" + key)) || fallback;
		} catch (error) {
			return fallback;
		}
	}

	function save(key, value) {
		try {
			window.localStorage.setItem("mascot-" + key, JSON.stringify(value));
		} catch (error) {
			// It lasts until the page is reloaded.
		}
	}

	function today() {
		var now = new Date();

		return now.getFullYear() + "-" + (now.getMonth() + 1) + "-" + now.getDate();
	}

	// A sprite that stays in the scene, behind the mascot and what it holds.
	function keep() {
		var sprite = create("sprite", stage);

		stage.insertBefore(sprite, friend);
		return sprite;
	}

	// The new frames are asked for now, not in the middle of an activity.
	new window.Image().src = "images/mascot/extras.svg";

	// x, y, facing and ticks change while it runs: the other scripts read them here.
	mascot.GROUND = GROUND;
	mascot.ROOF = ROOF;
	mascot.STEP = STEP;
	mascot.LEFT = LEFT;
	mascot.RIGHT = RIGHT;
	mascot.DOOR = DOOR;
	mascot.WINDOWS = WINDOWS;
	mascot.stage = stage;
	mascot.friend = friend;
	mascot.element = element;
	mascot.hat = hat;
	mascot.room = room;
	mascot.inside = inside;
	mascot.create = create;
	mascot.byId = byId;
	mascot.weather = weather;
	mascot.storm = storm;
	mascot.raining = raining;
	mascot.fine = fine;
	mascot.night = night;
	mascot.between = between;
	mascot.pick = pick;
	mascot.frame = frame;
	mascot.showSprite = showSprite;
	mascot.showFriend = showFriend;
	mascot.showFront = showFront;
	mascot.show = show;
	mascot.wait = wait;
	mascot.once = once;
	mascot.during = during;
	mascot.walk = walk;
	mascot.play = play;
	mascot.jump = jump;
	mascot.enter = enter;
	mascot.leave = leave;
	mascot.emit = emit;
	mascot.tidy = tidy;
	mascot.hidePuffs = hidePuffs;
	mascot.pajamas = pajamas;
	mascot.load = load;
	mascot.save = save;
	mascot.today = today;
	mascot.keep = keep;
	window.Mascot = mascot;
}());
