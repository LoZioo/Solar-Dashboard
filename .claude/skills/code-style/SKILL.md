---
name: code-style
description: Apply Solar-Retro-Cottage conventions to HTML, CSS, JavaScript, Python tools, and Home Assistant configuration.
---

# Code Style

Use native HTML, CSS, and JavaScript. Check browser support for new syntax and APIs against the target tablets. Keep dependencies, animations, and background updates to a minimum.

## Common conventions

Indent source files with tabs at a visual width of four spaces. End each file with one newline. Group related code and separate logical blocks with a blank line. Use descriptive English identifiers and preserve the language of the existing interface.

Keep author and license notices in project documentation and preserve user-written comments. Omit copyright headers in source files. Document public APIs and explain compatibility workarounds where their purpose is unclear.

## HTML

Use semantic elements and native buttons for actions. Give controls accessible names and associate labels with inputs. Set the document language to match the interface. Keep each reading close to its label and unit.

## CSS

Use lowercase, hyphenated class names. Group rules by component and keep responsive overrides close to the rules they adjust. Use readable type, strong contrast, and touch targets with enough space between them. Check portrait and landscape layouts. Pair status colors with text or another visible indicator.

## JavaScript

Use `camelCase` for variables and functions and `UPPER_SNAKE_CASE` for fixed constants. Include units in names where they clarify a value, such as `POLL_INTERVAL_MS`. Use braces for control blocks and spaces around binary operators.

Keep data retrieval separate from display formatting. Preserve zero readings and handle missing, unavailable, and stale data explicitly. Show connection status and the time of the last valid reading. Update only the elements that changed and avoid overlapping requests.

## Python

Use Python for local tools in `tools/`. Write any log files under the repository's `logs/` directory. Resolve paths from `__file__` with `pathlib.Path` so tools work from any working directory.

- Start `__init__.py` files with a module docstring on line one. In other Python files, leave line one blank and put `# Imports` on line two. Use tabs for indentation and double quotes for strings. Reserve single quotes for individual characters such as `'w'`. Use f-strings for interpolation.
- Use only the sections the file needs. Order imports as `Imports` for standard and third-party libraries, `Local imports` for project modules, and `Module imports` for relative imports. Group related module imports and keep `from` imports together.
- Follow imports with `Constants`, `Types`, `Local variables`, `Functions`, `Classes`, and `App` as applicable. Use the same banner for each section, followed by a blank line.

```python
# Functions
# --------------------------------------------------------------------- #

def format_power(watts: int) -> str:
	return f"{watts} W"
```

- Use `UPPER_SNAKE_CASE` without a leading underscore for constants such as `REFRESH_MS`. Use lowercase `snake_case` without leading underscores for all variables and functions, including module variables and internal functions. Examples include `frames`, `stop`, and `format_power`. Use `PascalCase` for classes, `@final` for classes closed to extension, and `snake_case_t` for type aliases.
- Annotate parameters and returned values in new or modified functions. Omit `-> None` for implicit returns. Use `X | None` for optional types and built-in generics such as `list[str]` and `dict[str, int]`.
- Prefer single-line signatures. For multiline methods keep `self` on the first line, indent one parameter per line with a tab, and align the closing parenthesis with `def`. Wrap long calls with one argument per line. Separate logical blocks with empty lines, including a blank line before `except` and `finally`.
- Document only modules, classes, and public APIs. Use double quotes for one-line docstrings, such as `"Expose the shared logger."`. In `__init__.py`, put any direct relative imports immediately below the one-line module docstring, without a blank line or section banner. Use triple double quotes for multiline docstrings in the typed Google format from VS Code autoDocstring (`njpwerner.autodocstring`). Start with a short English summary, then a blank line and only the applicable sections in this order: `Args:`, `Raises:`, `Yields:` or `Returns:`. Indent entries with a tab. Use `name (type): Description.` for arguments and `type: Description.` for return values. Include defaults for optional arguments. Keep section banners and reserve `# !!!` for explicit user requests.
- Catch exceptions at the boundary that handles them. Log the error and use a bare `raise` when the caller needs to handle it. Use `except Exception as e:` for a general handler.

- Within each import section, order imported symbols by type aliases, classes, functions, constants, and variables. Declare typed instance attributes above the methods in the same order as their assignments in the constructor.
- Outside `__init__.py`, leave a blank line after a docstring unless the entire remaining body is a single simple statement on one line.
- Keep synchronous modules in `tools/modules/` and export their public interface from `__init__.py`. Use relative imports between modules. In `__init__.py`, re-export symbols directly with a trailing `# type: ignore` and preserve the logger export exactly as `from .logger import logger, init_logger # type: ignore`. Import the shared logger with `from ..log import logger` in a module. In entry scripts, use `from modules.log import init_logger, logger` under `Local imports`. Configure the shared logger in `App` with `init_logger(logger.name, level, log_file)` and define `main() -> int`. Write all log messages and logged exception messages in English. Use `logger.exception` inside exception handlers. Quote paths with double quotes in interpolated log and error messages.

## Home Assistant configuration

Keep the server address and entity IDs configurable. Keep credentials outside the repository and public dashboard files. If an integration uses YAML, indent with two spaces and put each mapping key or list item on its own line.
