/*
 * The dashed connectors and the segments moving along the cables.
 */

(function () {
	"use strict";

	var dashboard = window.Dashboard;

	if (!dashboard) {
		return;
	}

	var byId = dashboard.byId;
	var setAttribute = dashboard.setAttribute;
	var hasValue = dashboard.hasValue;

	// Smaller powers are sensor noise: nothing flows.
	var MIN_FLOW_W = 25;

	// Speed of the moving segments, and distance between one and the next, in pixels.
	var SPEED = 30;
	var SPACING = 50;
	var SEGMENT = 12;
	var START_DELAY = 1500;
	// Length of cable over which a segment appears and disappears.
	var FADE = 12;
	var timers = {};

	// Keyframes that move a segment along a cable, following its curves. The segment
	// starts at the given fraction of the way: the tablet does not respect
	// animation delays well enough to keep the segments evenly spaced.
	function buildKeyframes(name, path, from, to, offsetX, offsetY, phase) {
		var length = path.getTotalLength();
		var steps = Math.ceil(Math.abs(to - from) / 4);
		var rules = "";
		var angle = null;
		// A short cable clips a segment that travels further than the cable is long.
		var clipped = Math.abs(to - from) > length;
		var fade = clipped ? Math.min(FADE, length / 2) : FADE;
		var i;

		// Positions before the start and after the end continue in a straight line.
		function point(distance) {
			var inside = Math.max(0, Math.min(length, distance));
			var found = path.getPointAtLength(inside);
			var next;

			if (inside === distance) {
				return { x: found.x, y: found.y };
			}

			next = path.getPointAtLength(inside === 0 ? 1 : length - 1);

			return {
				x: found.x + (found.x - next.x) * Math.abs(distance - inside),
				y: found.y + (found.y - next.y) * Math.abs(distance - inside)
			};
		}

		// One keyframe at a moment of the cycle (0 to 1), at a fraction of the way.
		function frame(moment, way) {
			var distance = from + (to - from) * way;
			var here = point(distance);
			var before = point(distance - 1);
			var after = point(distance + 1);
			var turn = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI;

			// Distance from the nearer end of the way, where the segment is invisible.
			var edge = clipped ? Math.min(distance, length - distance) :
				Math.min(Math.abs(distance - from), Math.abs(to - distance));

			// Keep turning the short way between one frame and the next.
			if (angle !== null) {
				turn -= 360 * Math.round((turn - angle) / 360);
			}
			angle = turn;

			rules += (100 * moment).toFixed(3) + "% { -webkit-transform: translate3d(" +
				(here.x - offsetX).toFixed(1) + "px, " + (here.y - offsetY).toFixed(1) + "px, 0) rotate(" +
				angle.toFixed(1) + "deg); opacity: " + Math.max(0, Math.min(1, edge / fade)).toFixed(2) + "; }\n";
		}

		// The segment reaches the end of the cable at this moment and starts again.
		var wrap = 1 - phase;
		var wrapped = false;

		for (i = 0; i <= steps; i++) {
			var moment = i / steps;

			if (!wrapped && phase > 0 && moment >= wrap) {
				frame(wrap, 1);
				frame(wrap + 0.0001, 0);
				wrapped = true;
			}
			if (!wrapped) {
				frame(moment, moment + phase);
			} else if (moment > wrap + 0.0001) {
				frame(moment, moment - wrap);
			}
		}

		return "@-webkit-keyframes " + name + " {\n" + rules + "}\n";
	}

	// Create the segments of a cable, moving forwards or backwards.
	function buildSegments(id, direction) {
		var path = byId(id).querySelector(".track");
		var box = byId(id + "-segments");
		var length = path.getTotalLength();
		var short = length < SPACING / 2;
		var size = short ? Math.min(SEGMENT, length / 2) : SEGMENT;
		// A short cable lets one segment in and out of a clipping box.
		var from = short ? -size / 2 : size / 2;
		var to = short ? from + SPACING : length - size / 2;
		var count = short ? 1 : Math.max(1, Math.round((to - from) / SPACING));
		var duration = (to - from) / SPEED;
		var name = id + (direction < 0 ? "-back" : "-forward");
		var offsetX = 0;
		var offsetY = 0;
		var rules = "";
		var segment;
		var i;

		box.innerHTML = "";
		box.className = short ? "clip" : "";

		if (short) {
			// Only vertical cables are this short.
			offsetX = path.getPointAtLength(0).x - 2;
			offsetY = Math.min(path.getPointAtLength(0).y, path.getPointAtLength(length).y);
			box.style.left = offsetX + "px";
			box.style.top = offsetY + "px";
			box.style.height = length + "px";
		}

		for (i = 0; i < count; i++) {
			rules += direction < 0 ?
				buildKeyframes(name + i, path, to, from, offsetX, offsetY, i / count) :
				buildKeyframes(name + i, path, from, to, offsetX, offsetY, i / count);

			segment = document.createElement("span");
			segment.className = "segment";
			segment.style.width = size + "px";
			segment.style.marginLeft = -size / 2 + "px";
			segment.style.display = "none";
			box.appendChild(segment);
		}
		byId(id + "-keyframes").textContent = rules;

		// The tablet gets the segments out of step if they start while it is still busy
		// loading the page.
		window.clearTimeout(timers[id]);
		timers[id] = window.setTimeout(function () {
			var list = box.childNodes;
			var j;

			for (j = 0; j < list.length; j++) {
				list[j].style.webkitAnimation = name + j + " " + duration + "s linear infinite";
				list[j].style.display = "block";
			}
		}, START_DELAY);
	}

	function createSegmentBox(id) {
		var box = document.createElement("div");
		var keyframes = document.createElement("style");
		var holder = document.createElement("div");

		box.id = id + "-segments";
		keyframes.id = id + "-keyframes";
		holder.id = id + "-holder";
		holder.appendChild(box);
		byId("segments").appendChild(holder);
		document.head.appendChild(keyframes);
	}

	// The sign of the watts gives the direction of the moving segments.
	// A warm flow is drawn in orange. minimum: the smallest power that flows.
	function setFlow(id, watts, warm, minimum) {
		var active = hasValue(watts) && Math.abs(watts) >= (minimum || MIN_FLOW_W);
		var direction = watts < 0 ? -1 : 1;
		var flow = byId(id);
		var holder;

		if (!byId(id + "-holder")) {
			createSegmentBox(id);
		}
		holder = byId(id + "-holder");

		flow.style.display = active ? "block" : "none";
		setAttribute(flow, "class", warm ? "flow warm" : "flow");
		holder.style.display = active ? "block" : "none";
		holder.className = warm ? "warm" : "";

		// Rebuilding restarts the animation: do it only when the direction changes.
		if (active && holder.getAttribute("data-direction") !== String(direction)) {
			holder.setAttribute("data-direction", direction);
			buildSegments(id, direction);
		}
	}

	// Draw the dashed connectors. Their horizontal ends stay at the same distance
	// from the value text, the other ends are fixed points of the scene.
	function layoutLinks() {
		var GAP = 8;
		var height = document.querySelector(".dashboard").offsetHeight;
		var middle = height / 2;
		var bottom = height - 55;

		function valueLeft(id) {
			var value = byId(id);

			return value.offsetParent.offsetLeft + value.offsetLeft;
		}

		function valueRight(id) {
			return valueLeft(id) + byId(id).offsetWidth;
		}

		function draw(id, d) {
			setAttribute(byId(id), "d", d);
		}

		setAttribute(byId("links"), "height", height);
		draw("link-load", "M400 70 V" + (middle - 134));
		draw("link-solar", "M" + (valueRight("solar-value") + GAP) + " 54 H310 Q322 54 322 66 V" + (middle - 121));
		draw("link-grid", "M" + (valueLeft("grid-value") - GAP) + " 52 H624 Q612 52 612 64 V" + (middle - 122));
		draw("link-battery", "M302 " + (middle + 137) + " V" + (bottom - 12) + " Q302 " + bottom +
			" 290 " + bottom + " H" + (valueRight("battery-value") + GAP));
	}

	dashboard.setFlow = setFlow;
	dashboard.layoutLinks = layoutLinks;
	dashboard.MIN_FLOW_W = MIN_FLOW_W;
}());
