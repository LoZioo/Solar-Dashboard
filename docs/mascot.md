# Mascot

The Claude Code mascot lives around the house. It needs no settings: it chooses what to do from the readings, the weather, the season and the clock.

This is an unofficial project, not affiliated with or endorsed by Anthropic. Claude and the Claude Code mascot, Clawd, belong to Anthropic, and the license of this repository does not cover them.

## Contents

1. [How it chooses](#1-how-it-chooses)
2. [The plant](#2-the-plant)
3. [Clock and calendar](#3-clock-and-calendar)
4. [Weather and seasons](#4-weather-and-seasons)
5. [Hobbies](#5-hobbies)
6. [Friends and visitors](#6-friends-and-visitors)
7. [Garage and car](#7-garage-and-car)
8. [Indoors](#8-indoors)
9. [Things that build up](#9-things-that-build-up)

## 1. How it chooses

Activities happen at random among those that fit the moment. A short rest of 5 to 30 seconds separates them, and many wait before they come back, from 10 minutes to 4 hours.

In the rain it mostly stays indoors. In a thunderstorm it runs home. At night it sleeps more often.

Each activity has a name in the code, listed in the tables below. The code is in `www/js/effects/mascot/`.

## 2. The plant

These activities follow the readings.

| Name | When | What happens |
| --- | --- | --- |
| `yawn` | Battery low | Dozes beside the battery, or goes to bed. |
| `pedal` | Battery low, dry weather | Pedals to charge it. |
| `trophy` | Battery full | Holds up a cup. |
| `charge` | Battery charging | Carries a spark to the battery. |
| `lightsoff` | House above 2000 W | Runs in and switches the lights off. |
| `parcels` | Exporting | Throws parcels of energy to the utility pole. |
| `hop` | Exporting | Hops with joy. |
| `sunbathe` | Solar above 1000 W | Sunbathes in sunglasses. |
| `eggs` | Solar above 1500 W | Fries eggs on the panels. |
| `carcharge` | Exporting, or solar above 1500 W | Charges the car. |
| `dinner` | 19 to 23, nothing bought from the grid | Dinner by candlelight with the sweetheart. |

## 3. Clock and calendar

These activities follow the time of day and the day of the week.

| Name | When | What happens |
| --- | --- | --- |
| `wake` | First time between 6 and 10 | Wakes up and has a coffee. |
| `midnight` | Just after midnight | Looks at the alarm clock and runs to bed. |
| `picnic` | 12 to 14 | Picnic on the lawn. |
| `barbecue` | 18 to 22 | Barbecue. |
| `party` | Friday evening | Party with coloured lights. |
| `campfire` | Night | Sits by a fire. |
| `stargaze` | Clear night | Looks through a telescope. |
| `bench` | Sunset and night | Reads on a bench, with a lantern after dark. |

On Sunday it wears pyjamas. On holidays it wears the matching hat.

## 4. Weather and seasons

These activities need a kind of weather or a season.

| Name | When | What happens |
| --- | --- | --- |
| `puddle` | Rain | Jumps in the puddles. |
| `rainbow` | Within an hour after rain | Admires a rainbow. |
| `snowman` | Snow | Builds a snowman. |
| `snowfight` | Snow, daytime | Snowball fight with a friend. |
| `angel` | Snow, daytime | Makes a snow angel. |
| `sled` | Snow, daytime | Slides down the lawn on a sled. |
| `icerink` | Snow, daytime | Skates on a frozen pond. |
| `sneeze` | 5° or less | Sneezes. |
| `feed` | Winter, daytime | Fills the bird feeder. |
| `rake` | Autumn | Rakes the leaves and jumps into the heap. |
| `parasol` | Summer, fine weather | Rests under a parasol. |
| `lemonade` | Summer, fine weather | Sells lemonade to friends. |
| `icecream`, `pool` | 27° or more | Eats an ice cream or swims. |
| `kite` | Fine or windy | Flies a kite. |
| `nap` | Fine day | Dozes in the open air. |
| `hedgehog` | Evening, except in winter | Watches a hedgehog go by. |

## 5. Hobbies

These happen on dry days, most of them in daylight.

| Name | What happens |
| --- | --- |
| `stroll`, `wave`, `dance`, `selfie` | Walks, waves, dances or takes a selfie. |
| `clean`, `repair`, `water` | Wipes and sweeps the panels, fixes the inverter or waters the plants. |
| `exercise`, `yoga`, `football`, `skate`, `bike` | Keeps fit. |
| `flower`, `mow`, `laundry` | Looks after a flower, mows the lawn or hangs the washing. |
| `fish`, `paint`, `guitar` | Fishes, paints or plays. |
| `butterfly`, `balloon` | Chases a butterfly or holds a balloon. |
| `bubbles`, `juggle`, `magic`, `airplane` | Little games. |

## 6. Friends and visitors

Someone comes to the house.

| Name | What happens |
| --- | --- |
| `visit`, `friend`, `gang` | One or two friends drop by. |
| `sweetheart` | A rose, a dance, a picnic, a sit together or an evening at home. |
| `letter` | The sweetheart leaves a letter in the mailbox. |
| `mail`, `drone` | A parcel arrives by postman or by drone. |
| `airballoon` | A hot air balloon crosses the sky. |
| `cat` | Gets the cat down from the roof. |
| `ufo` | A flying saucer tries to take it away. |

### The cat

A grey cat lives around the house on its own. It climbs the garage, the roof, the utility pole, a tree and the kennel, walks about the lawn and the vegetable garden, washes, hunts and naps. It sleeps more at night, goes under the roof in the rain or snow, and meows when touched.

### The dog

Once the puppy of `dog` has arrived, it also comes out of its kennel on its own. It strolls, sniffs, digs, chases its tail, runs about, dozes and runs to say hello. With the cat it cuddles, naps side by side or plays chase up the tree. It stays in at night most of the time and whenever it rains or snows. Touch the kennel to call it, or touch the dog to hear it bark.

## 7. Garage and car

The garage door opens onto a workshop. The car or a blue motorcycle comes out, at random.

| Name | What happens |
| --- | --- |
| `workshop` | Works at the bench. |
| `carwash`, `carfix` | Washes or repairs the car or the motorcycle. |
| `trip` | Drives or rides to the shops and brings the bags home. |
| `honk` | The car or the motorcycle says hello when the garage is touched. |

## 8. Indoors

It opens the front door, walks in and appears at the upper windows: it says hello, reads, has coffee, cooks, dances, works out, watches television, uses the phone or looks through a telescope. These are the `home` and `sleep` activities.

## 9. Things that build up

Each device remembers these in its browser storage. Clearing the browser data starts them again.

| Name | What happens |
| --- | --- |
| `garden` | Sows a vegetable garden. The tomatoes are ready after a week. |
| `dog` | A puppy arrives, gets a kennel and then goes for walks. |
| `build`, `treehouse` | Builds a tree house, one piece a day, then sits in it. |
| `record` | Solar power beats the best of an earlier day by 100 W: a flag goes up on the roof. |
| `medal` | A day almost without grid power. The page must stay open from 8 to 21. |
