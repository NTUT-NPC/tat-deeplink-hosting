# Tattoo and TAT deep-link hosting

Cloudflare Worker for [Tattoo's](https://github.com/NTUT-NPC/tattoo) Android App Links and iOS Universal Links. Currently supports `/campus-map`.

| Flavor | Link host | Browser fallback |
| --- | --- | --- |
| Staging | `tattoo.ntut.app` | `https://ntut.app/beta` |
| Production | `tat.ntut.app` | `https://ntut.app/` |

Association files live in `staging/` and `production/` and are served under `/.well-known/`. Pushes to `main` deploy automatically through Cloudflare Workers Builds.
