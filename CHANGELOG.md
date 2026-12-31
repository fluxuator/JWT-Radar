# Changelog

All notable changes to JWT Radar are listed here, grouped by release series. New releases are added at the top
automatically.

## [1.14.5](https://github.com/fluxuator/JWT-Radar/compare/1.14.4...1.14.5) (2026-12-31)

## [1.14.4](https://github.com/fluxuator/JWT-Radar/compare/1.14.3...1.14.4) (2026-12-31)

## [1.14.3](https://github.com/fluxuator/JWT-Radar/compare/1.14.2...1.14.3) (2026-12-27)

### Bug Fixes

* **ui:** use a 4px icon gap in the popup site row ([#91](https://github.com/fluxuator/JWT-Radar/issues/91)) ([149543e](https://github.com/fluxuator/JWT-Radar/commit/149543e156d1508924c0921df3326ca8fafc84e3))

## [1.14.2](https://github.com/fluxuator/JWT-Radar/compare/1.14.1...1.14.2) (2026-12-27)

### Bug Fixes

* **ui:** align icon links in the popup and Settings ([#90](https://github.com/fluxuator/JWT-Radar/issues/90)) ([5b7a5b9](https://github.com/fluxuator/JWT-Radar/commit/5b7a5b97fb1ace3e5c7c1572e4da05f072d1746b))

## [1.14.1](https://github.com/fluxuator/JWT-Radar/compare/1.14.0...1.14.1) (2026-12-27)

## [1.14.0](https://github.com/fluxuator/JWT-Radar/compare/1.13.8...1.14.0) (2026-12-25)

### Features

* take the shared components from plugwright 1.2.0 ([#80](https://github.com/fluxuator/JWT-Radar/issues/80)) ([82abc52](https://github.com/fluxuator/JWT-Radar/commit/82abc524a8a2db32c15dbec160c42eac3cd39abc))

## [1.13.8](https://github.com/fluxuator/JWT-Radar/compare/1.13.7...1.13.8) (2026-12-25)

### Improvements

* Smaller extension size. Nothing changes in how it looks or works.

## [1.13.7](https://github.com/fluxuator/JWT-Radar/compare/1.13.6...1.13.7) (2026-12-20)

### Bug Fixes

* one empty state layout for the DevTools panel, the unsupported page state and a better filter ([#60](https://github.com/fluxuator/JWT-Radar/issues/60)) ([11a28ae](https://github.com/fluxuator/JWT-Radar/commit/11a28ae8f84893768e18ca7e9e378b03676eed58))

## [1.13.6](https://github.com/fluxuator/JWT-Radar/compare/1.13.5...1.13.6) (2026-12-19)

### Bug Fixes

* refine the popup token list and the DevTools inspector layout ([#57](https://github.com/fluxuator/JWT-Radar/issues/57)) ([c0ae01e](https://github.com/fluxuator/JWT-Radar/commit/c0ae01ee04c1514957c68270073267cdffa6d10d))

## 1.13 (2026-12-19)

### Features

- Redesigned toolbar icons: a larger, transparent radar with a status overlay for paused, copied, expired and
  unsupported states. Scanning off shows a pause symbol, also in the popup.

### Bug Fixes

- The popup opens again after every permission grant, not only the first.
- The website row sits directly above the footer in the setup steps.
- DevTools panel: section focus rings are whole, and Timestamps sit beside History with the raw value in a column.

## 1.12 (2026-12-18)

### Features

- Pause scanning for one website, in place, from the radar button.
- Popup refinements.

## 1.11 (2026-12-18)

### Features

- Interface refinement: pill-based corner radii, Help icons, token removal and expired tokens.

## 1.10 (2026-12-16)

### Features

- Port ranges and clearer errors in the website and related host fields.

## 1.9 (2026-12-16)

### Features

- Manual decoder in the DevTools inspector, with shared controls and clipboard fixes.

## 1.7 to 1.8 (2026-12-15)

### Features

- DevTools panel: separate token history and token comparison, a tidier Claims table and a clearer raw JWT section.

## 1.4 to 1.6 (2026-12-15)

### Features

- Clear now buttons for the two clear shortcuts in Settings.
- Clipboard timer explanation, a caption on the countdown ring and an auto-clear tip after the first copy.
- A hint when a token goes to another website.
- Reload is offered only for pages opened before the website was allowed.

## 1.0 to 1.3 (2026-12-14 to 2026-12-15)

### Features

- First release: token detection on allowed websites, Quick Copy, clipboard auto-clear, token retention, keyboard
  shortcuts, a DevTools inspector and a popup with a radar.
- Support diagnostics with a copyable report.
- Toolbar icon states, including a paused website, with the radar sweep drawn in code.

### Bug Fixes

- Header tokens are found right after the first website is allowed.
- A reload hint shows on the toolbar icon while a website waits for its first token.
- Links to the privacy policy, the source code and the issue tracker.
