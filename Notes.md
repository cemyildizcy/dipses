# Notes

Started 22 December 2026. Dated decisions and dead ends go here.

- 22 Dec, 14:44. While fetching the Türkiye test set with five parallel connections, the KOERI server began to refuse connections. It had worked with three. We stopped, waited, and went on with two and a pause. Lesson for the website: never more than one request in flight per station, a shared cache, and a page that works when the server does not.
- 22 Dec. CREW and ETHZ left out of training: no licence stated where we looked. INSTANCE alone (CC BY 4.0).
- 22 Dec, 16:16. Gate 2 passed. The website started only after that.
- 22 Dec, evening. Recordings from the test set carry half counts, because their median was removed. The website ships them rounded down; the model removes the mean itself, so its picks do not change (checked).
- 22 Dec, evening. The bundler turns our module worker into a classic one. A test that starts the worker itself must not ask for `type: "module"`.
- 22 Dec, evening. `stale-while-revalidate` and `max-age` were removed from the station route: with them, open pages showed data up to four minutes older than necessary.
