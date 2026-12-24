---
name: code-style
description: Apply Solar-Dashboard conventions to HTML, CSS, JavaScript, and Home Assistant configuration.
---

# Code Style

Use native HTML, CSS, and JavaScript. Check browser support for new syntax and APIs against the target tablets. Keep dependencies, animations, and background updates to a minimum.

## Common conventions

Indent source files with tabs at a visual width of four spaces. End each file with one newline. Group related code and separate logical blocks with a blank line. Use descriptive English identifiers and preserve the language of the existing interface.

Retain author and license notices and user-written comments. Document public APIs and explain compatibility workarounds where their purpose is unclear.

## HTML

Use semantic elements and native buttons for actions. Give controls accessible names and associate labels with inputs. Set the document language to match the interface. Keep each reading close to its label and unit.

## CSS

Use lowercase, hyphenated class names. Group rules by component and keep responsive overrides close to the rules they adjust. Use readable type, strong contrast, and touch targets with enough space between them. Check portrait and landscape layouts. Pair status colors with text or another visible indicator.

## JavaScript

Use `camelCase` for variables and functions and `UPPER_SNAKE_CASE` for fixed constants. Include units in names where they clarify a value, such as `POLL_INTERVAL_MS`. Use braces for control blocks and spaces around binary operators.

Keep data retrieval separate from display formatting. Preserve zero readings and handle missing, unavailable, and stale data explicitly. Show connection status and the time of the last valid reading. Update only the elements that changed and avoid overlapping requests.

## Home Assistant configuration

Keep the server address and entity IDs configurable. Keep credentials outside the repository and public dashboard files. If an integration uses YAML, indent with two spaces and put each mapping key or list item on its own line.
