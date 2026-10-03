# Providers

The current map has no visible OpenMapTiles, OpenStreetMap or RainViewer credit
strip, following the user's UI request. OpenFreeMap and RainViewer still require
visible attribution; this build should not be distributed until that conflict
is resolved. The dark style is a local retint of OpenFreeMap vector layers;
the provider URLs and radar colors are unchanged.

## Light base map (UI tuning, 2026-09-23): OpenFreeMap Positron

The light map now uses `https://tiles.openfreemap.org/styles/positron` through
MapLibre Native. It replaces the OSM standard raster below, whose labels were
baked into the image. The vector style lets the radar sit above land, roads and
water while map labels remain above it. The precipitation palette is unchanged.
The dark map uses a retinted snapshot of OpenFreeMap's dark vector style.
The map and radar credit strip is currently hidden in both themes at the
user's request. OpenFreeMap's homepage says its own name in the credit is
optional, while attribution to its data sources remains required.

The [OpenFreeMap homepage](https://openfreemap.org/), [mobile integration
guide](https://openfreemap.org/quick_start/) and [terms](https://openfreemap.org/tos/)
were rechecked on 2026-09-23. Public use requires no key or account; attribution
is required. Service is best effort. The app loads only visible map resources
through the native cache, with no offline pack or bulk harvesting. The service
receives the viewed area and IP address. At the check, the Positron style had
55 layers, including `waterway_line_label` and `label_city`. Its tile metadata
advertised OpenStreetMap attribution and source zoom 14. `npm run smoke:map`
fetched the style, one actual Gdynia vector tile (140,127 bytes), glyph PBF
(76,580 bytes), sprite index (264 entries) and sprite PNG (49,454 bytes).
The dated tile path is read from the current source metadata, not bundled.
The style JSON snapshots are bundled under `src/providers/styles/` with a
transparent `radar-label-anchor` added just before the first symbol layer in
both themes. This fixed ID avoids a MapLibre Android crash when `beforeId`
changes during a theme reload. External tiles, glyphs and sprites still use
the provider URLs in each style. Recheck the snapshots against upstream style
updates when changing the map provider; `smoke:map` checks the light style's
source and anchor against live resources.

The original M1 provider record follows for history; it is no longer the active
light style.

## Base map (M1): OpenStreetMap standard raster

Selected for this small, personal-use Android application. No account, token or
payment is required. This is a community service with best-effort availability,
not a paid SLA. Recheck the policy before distributing the app or increasing use.

- Endpoint: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, 256-pixel tiles.
- Visible, linked `© OpenStreetMap contributors` attribution remains on the map.
- Native requests identify the app as
  `WeatherRadarPersonal/0.1 (Android; pl.konta.weatherradar)`.
  MapLibre 11.4's `TransformRequestManager.addHeader` replaces the default
  User-Agent for this host only. Native apps do not require a browser Referer.
- MapLibre Native retains its ambient tile cache. Its HTTP implementation passes
  ETag, Last-Modified, Cache-Control and Expires to the native cache, and sends
  conditional requests when appropriate. We never add cache-bypass headers.
- No offline downloads, region downloads or application basemap preloading.
  A small `patch-package` patch sets Android `prefetchZoomDelta = 0` before the
  native map is created. This disables the renderer's lower-zoom prefetch;
  the RN wrapper does not expose that native option. The dependency is pinned
  to 11.4.0 and `npm ci` applies the checked-in patch. Re-review on upgrade.
- Configuration and style are isolated in `src/providers/basemap.ts`. A future
  provider switch requires editing this module and checking the new policy.
  This is the authentic OSM light cartographic style, without precipitation
  recoloring or demo tiles. M5 adds a separate dark vector style below.
- Tile requests disclose the viewed area and IP address to OSM's service.
  GPS is requested only by an explicit tap; coordinates are kept locally as
  the map camera, never sent to a geocoding service in M1.

Checked 2026-09-22:

- [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/)
- [OSM attribution](https://www.openstreetmap.org/copyright)
- [OSMF privacy policy](https://osmfoundation.org/wiki/Privacy_Policy)
- [MapLibre Android HTTP implementation, 13.6.1](https://github.com/maplibre/maplibre-native/blob/android-v13.6.1/platform/android/MapLibreAndroid/src/main/java/org/maplibre/android/module/http/HttpRequestImpl.java)
- [Native map options](https://maplibre.org/maplibre-native/android/api/-map-libre%20-native%20-android/org.maplibre.android.maps/-map-libre-map-options/index.html)

The one-tile smoke check on 2026-09-22 at 14:51:15 UTC returned an actual
256×256 PNG (35,030 bytes), HTTP 200 and
`Cache-Control: max-age=525161, stale-while-revalidate=604800, stale-if-error=604800`.
Run `npm run smoke:map` for a single Gdynia viewport tile; do not turn this
script into a tile crawler.

Android verification on the Pixel_10 / API 36 emulator also rendered real tiles.
Temporary native debug logging confirmed the User-Agent override was applied
and cached requests received HTTP 304 responses. Verbose logging was removed
after verification. Disabling Wi-Fi and mobile data retained the cached viewport
and displayed the offline notice (translated to English after the initial M1 check). This does not provide offline download
functionality or guarantee cache coverage.

## Dark base map (M5): OpenFreeMap

The dark mode uses a bundled snapshot of OpenFreeMap's
`https://tiles.openfreemap.org/styles/dark` MapLibre vector style. Both light
and dark modes use OpenFreeMap vector resources and never recolor the
RainViewer overlay. The style's OpenMapTiles source declares OpenStreetMap data
attribution. The current UI omits those credits at the user's request.
OpenFreeMap does not require a key, account, or payment. The public service is
best effort, without an uptime guarantee. Its terms prohibit automated
harvesting; the app loads ordinary viewport tiles only, uses the native cache,
and does not create offline packs or prefetch basemap regions. The tile service
receives the viewed area and IP address. No private key is bundled.

Checked 2026-09-23 against the provider's [homepage](https://openfreemap.org/)
and [terms](https://openfreemap.org/tos/). The actual dark style returned JSON
with 47 layers, a vector source, glyphs and sprites. The source metadata at
`https://tiles.openfreemap.org/planet` returned its current tile template and
maximum zoom 14. One Gdynia tile from that template at z7/x70/y40 returned
140,127 bytes of `application/vnd.mapbox-vector-tile` and a public max-age
31,536,000 cache header. That dated tile path was checked only during
verification; the application always follows the current style/source URLs.

## Radar (M2): RainViewer

Checked 2026-09-22 against the [API terms](https://www.rainviewer.com/api.html),
[Weather Maps schema](https://www.rainviewer.com/api/weather-maps-api.html),
[transition summary](https://www.rainviewer.com/api/transition-faq.html) and
[color table](https://www.rainviewer.com/api/color-schemes.html).
Personal use is permitted without an account/token. RainViewer requires visible
linked credit, which the current map UI omits at the user's request. Service
availability and regional coverage are not guaranteed.

The transition summary is stricter than the general FAQ: use past history only,
Universal Blue (scheme 2), source zoom at most 7 and a 100 requests/IP/minute
ceiling. The real response contained 13 past frames over two hours, with empty
nowcast and satellite arrays. The application ignores those future/satellite
fields. Tile URLs always use the returned HTTPS host and opaque frame path.
The smoke check found hash-like paths, not timestamp paths.

At 15:17:43 UTC, the live metadata described 13 frames from 13:10 to 15:10 UTC.
The actual Gdynia tile at z7/x70/y40 returned a valid 256×256 PNG (2,316 bytes),
HTTP 200 and `Cache-Control: max-age=172800`. Evidence and a tile image are saved
by `npm run smoke:radar` under ignored `artifacts/`.

Rendering uses 256-pixel source tiles, smoothing on and snow recoloring off
(`2/1_0.png`). Native overscaling permits map zoom beyond 7 without requesting
unsupported radar zoom levels. The legend samples the official Universal Blue
rain column at 15, 20, 30, 35, 40, 45 and 50 dBZ, including the correct dark red
at 50 dBZ. It represents reflectivity, not rainfall rate. Weak returns below
15 dBZ can also appear; the legend is a sampled scale, not a coverage test.

Frame time is composite generation time; contributing observations may be older.
It is displayed separately from the last successful metadata fetch. A 20-minute
threshold flags outdated history and older selected frames. Blank/transparent
pixels do not establish dry weather. The coverage caveat is always visible;
the provider's coverage mask is not yet integrated.

### Loading, caching and request limits

- Metadata is validated, sorted and deduplicated; malformed entries produce a
  partial-history notice. Empty history is distinguished from a request failure.
  Refresh at launch and every five foreground minutes; failures retry with
  backoff from 15 seconds up to five minutes. Requests time out after 15 seconds
  and are aborted when backgrounded/offline.
- Persist usable metadata plus its original successful-fetch timestamp. Restore
  it on launch, then refresh; cached data does not become fresh merely by loading
  from disk. Native tiles retain provider caching headers and the ambient cache.
- Prepare every returned past frame for the current viewport, one source at a
  time, underneath the opaque basemap. Keep prepared sources mounted so playback
  changes only layer opacity. A preparation counter remains visible until all
  frames are ready; playback waits for that preparation to finish. Panning,
  zooming or switching map theme clears prepared viewport frames and starts
  again for the new view. No second map, offline packs, region scans or
  basemap prefetch.
- Estimate the source-zoom tile count from visible bounds and reserve twice
  that count against a 64-tile rolling-minute preparation budget. This leaves
  room for the displayed frame below the native 80-request guard. Extremely
  wide views that cannot fit one frame in the preparation budget ask the user
  to zoom in. Native tile caching can satisfy repeated requests locally.
- The versioned Android patch tags fully-rendered events with installed staging
  layer IDs so late events cannot complete a newer scrub request. Source removal
  cancels obsolete tile work after scrubbing or camera changes. Camera movement
  suspends staging; backgrounding stops playback and native network access.
- The same patch caps outbound RainViewer tile requests at 80 per rolling minute
  per app process, leaving headroom for metadata. Excess requests receive a local
  429/Retry-After response without contacting the provider. Shared-IP traffic
  from other clients can still cause provider throttling. The UI pauses on tile
  failure/rate limiting and retains the previously loaded frame, with a retry
  notice. This budget does not guarantee availability.
- A staged frame times out after 12 seconds; selecting another frame retries.
  Loading/readiness is conservative: basemap loading can delay a radar transition.
  The previous frame remains visible at its own timestamp; coverage/partial
  notices remain necessary even for successfully rendered transparent tiles.

Forecast, warnings and lightning remain outside the completed radar slice.
# Open-Meteo forecast and geocoding (M3)

Verified 2026-09-22 against the official [forecast docs](https://open-meteo.com/en/docs),
[geocoding docs](https://open-meteo.com/en/docs/geocoding-api),
[terms](https://open-meteo.com/en/terms) and [pricing](https://open-meteo.com/en/pricing).
The free endpoints support personal noncommercial use without an API key.
Published limits: fewer than 10,000 calls/day, 5,000/hour and 600/minute; no uptime
guarantee. Commercial distribution requires revisiting the plan and terms.
Attribution is CC BY 4.0: forecast links to Open-Meteo; search credits Open-Meteo
and the underlying GeoNames location data. English results are requested, but
proper place names can fall back to native names where translations are absent.

- Geocoding: `https://geocoding-api.open-meteo.com/v1/search`, explicit submit,
  minimum two characters, eight results, `language=en`. No location permission
  needed. Query changes, sheet closure and backgrounding cancel obsolete requests.
- Forecast: `https://api.open-meteo.com/v1/forecast`, rounded coordinates (0.01°),
  `temperature_2m,precipitation_probability,precipitation,wind_speed_10m`, explicit
  Celsius/mm/kmh units, `timezone=auto`, `timeformat=unixtime`, three days requested
  to cover the next 24 hours even late in the day. Unix timestamps are UTC instants;
  format with the returned IANA timezone, never manually add an offset.
- The parser validates units, array lengths, hourly ordering, dates, timezone and
  numeric ranges. Null values remain missing. Precipitation refers to the preceding
  hour; probability means more than 0.1 mm. This is model output, not observed radar.
- A 30-minute persistent cache retains at most 12 locations, with original fetch
  timestamps. Refresh only while the forecast sheet is open and foregrounded.
  Requests time out after 15 seconds; failures back off from 30 seconds to 5 minutes.
  Cached data remains visible with error/stale status; unavailable locations and
  expired ranges have explicit empty states. No forecast background service.
- `npm.cmd run smoke:forecast` on 2026-09-22 at 16:49:29 UTC validated actual
  Gdynia results (54.51889, 18.53188) and 72 hourly entries in Europe/Warsaw,
  with all four requested fields and no null values in that particular response.
  Evidence: `artifacts/open-meteo-search.json`, `open-meteo-forecast.json` and
  `open-meteo-smoke.json`. No weather values are hardcoded into the app.

## IMGW meteorological warnings (M4)

Verified 2026-09-22: documented public endpoint
[`/api/data/warningsmeteo`](https://danepubliczne.imgw.pl/api/data/warningsmeteo)
and [API information/terms](https://danepubliczne.imgw.pl/apiinfo). No API key.
The terms permit private use and require source attribution, plus notice when
data is processed. Both prescribed Polish statements are displayed in the sheet;
the user explicitly approved original Polish warnings and credits within the
otherwise English UI. Warning wording is preserved verbatim, not translated or
summarized into safety advice. The official IMGW warnings page is linked.

The actual response is an array with `id`, `nazwa_zdarzenia`, `stopien` (string
1–3), `prawdopodobienstwo` (percentage string), `obowiazuje_od`, `obowiazuje_do`,
`opublikowano`, `tresc`, `komentarz`, `biuro`, and `teryt` (four-digit county codes).
Do not treat `teryt` as coordinates or generate polygons from the county names.
Missing probability stays unknown. Invalid records create a partial-feed warning;
an entirely invalid response preserves the previous cache and reports failure.
Duplicate IDs retain the newest publication; conflicting equal-time records fail
validation. A successful empty response replaces the previous warnings, allowing
removed/withdrawn bulletins to disappear. Absence is not labeled cancellation.

**Time convention:** API strings contain no offset. Treat them as Polish civil
time in `Europe/Warsaw`, independently of the device timezone. This is an adapter
interpretation corroborated against the matching official bulletin, not an explicit
timezone declaration in the API documentation. On 2026-09-22, warning
`Sk20260921094811163` (county `1217`, level 1, 80%) matched
`MAW_STAN_20260921094942162.pdf` from the
[official September archive](https://danepubliczne.imgw.pl/data/arch/ost_meteo/2026/09.zip):
published 21 September 11:48, valid from 21 September 18:00 until 22 September
24:00 (23 September 00:00). API wording and county matched. Local evidence:
`artifacts/imgw-warning-reference.pdf`. The archive was inspected during development;
the app fetches only the small JSON endpoint, never archive ZIPs.

Nonexistent spring DST times are rejected. For ambiguous autumn times the app
uses earliest start/latest end and visibly flags the ambiguity. Exact end time is
exclusive: a warning stops being active at its end, not at the next network poll.
Current/upcoming/expired are separate; old records can be inspected as expired.
Validity state updates at the next boundary, every 15 foreground seconds for clock
changes, and on resume. No push notifications or background service.

Fetch at launch and every five foreground minutes; 15-second request timeout,
retry backoff from 15 seconds to five minutes, cancellation on background/offline.
Persist one feed with its original successful fetch time. At 15 minutes it is
stale. Offline, failure, partial or stale data cannot yield a current no-warning
status. Previously known warnings remain available with clear qualification.
Polling interval is an app choice, not an IMGW latency/SLA promise.

`npm.cmd run smoke:warnings` at 17:14:14 UTC on 2026-09-22 validated one real
warning, no rejected records or unknown county codes, and nonempty original text.
Normalized validity: 2026-09-21 16:00 UTC to 2026-09-22 22:00 UTC.
Evidence: `artifacts/imgw-live.json`, `imgw-smoke.json`. An empty future response
can pass the smoke check; malformed or partially invalid responses cannot.

On 2026-09-23 the same documented endpoint returned HTTP 404 with an empty
body. The [official API page](https://danepubliczne.imgw.pl/apiinfo) still
lists it but does not define whether 404 means an empty warning feed or a
service problem. The app treats it as a failed refresh and labels current
warning status unconfirmed. It never converts that response to "no warnings".

### Native storm notifications (2026-09-25)

The official warnings endpoint returned HTTP 200 with exactly
`{"message":"Brak ostrzeżeń meteorologicznych"}` during verification. This
explicit sentinel is normalized as an empty feed; other message objects and
HTTP failures remain errors. Evidence: `artifacts/imgw-live.json` and
`artifacts/imgw-smoke.json`.

The user selected lightning proximity rather than county-warning notifications.
IMGW remains in-app information; it does not trigger native alerts.

### Administrative-area catalogue

The 380 counties are bundled from Statistics Poland's
[2026 KTS/TERYT correspondence table](https://stat.gov.pl/download/gfx/portalinformacyjny/pl/defaultstronaopisowa/5875/1/1/tablica_kts-teryt_2026.xls),
downloaded 2026-09-22. Source sheets: `Powiaty` and `Województwa`; the TERYT column
is used directly, not inferred from BDL statistical identifiers. `2262` is Gdynia
city; `1217` is tatrzański county. Official geographic names are preserved, while
county/city labels and casing are reformatted. The UI credits the source, edition,
acquisition date and processing per [GUS reuse conditions](https://bip.stat.gov.pl/en/contact-with-the-office/reuse-of-public-sector-information/).

Select a county manually, or explicitly choose All Poland. Search matches names,
regions or exact code, including input without diacritics. Selection persists and
never follows map/GPS. No location-to-county lookup or boundary dataset is claimed.
The catalogue is a versioned snapshot; refresh it when administrative units change.

To reproduce the catalogue (development only; no app/runtime dependencies):

```powershell
Invoke-WebRequest -UseBasicParsing 'https://stat.gov.pl/download/gfx/portalinformacyjny/pl/defaultstronaopisowa/5875/1/1/tablica_kts-teryt_2026.xls' -OutFile artifacts/gus-kts-teryt-2026.xls
python -m pip install --target artifacts/python-tools xlrd==2.0.2
python scripts/import-counties.py artifacts/gus-kts-teryt-2026.xls
```

## DMI lightning observations (deferred milestone)

Checked 2026-09-23 against the [DMI lightning API](https://www.dmi.dk/friedata/dokumentation/lightning-data-api), [data description](https://www.dmi.dk/friedata/dokumentation/lightning-data), [authentication notice](https://www.dmi.dk/friedata/dokumentation/authentication), and [terms](https://www.dmi.dk/friedata/dokumentation/terms-of-use). The public OGC Features endpoint supplies triangulated strokes as GeoJSON points with WGS84 coordinates, a UTC `properties.observed` occurrence time, and type 0/1 ground or type 2 cloud. No account or API key is needed. Data is CC BY 4.0, so the UI credits DMI, links the [license](https://creativecommons.org/licenses/by/4.0/) and DMI terms, and states that points are filtered by viewport and age. DMI estimates position accuracy at 500–2,000 m and warns that raw observations can contain errors.

DMI officially describes coverage as **Denmark and surrounding areas**, not all Poland. Direct queries on 2026-09-23 returned actual points in 18–19°E/54–55°N near Gdynia, 20–22°E/52–53°N near Warsaw, and 19–21°E/49–51°N in southern Poland during the previous month. This demonstrates some Polish observations, not complete or continuous detection coverage. The app says so and never interprets an empty response as no lightning. `npm.cmd run smoke:lightning` checked three actual Gdynia-area points; newest occurrence was 2026-09-05T23:24:54.363Z at the time of the check. That historical sample is verification evidence, not displayed as live data.

The app requests only the visible bbox when the user enables or refreshes the layer, limited to 5° on either axis, the latest hour, and 500 points. Hitting the 500-point page limit signals possible truncation; the user can zoom in. DMI supplied a `next` link even for a 12-point page whose successor was empty, so that link alone is not used as proof of missing observations. No automatic polling, background requests, bulk download, persistent strike history or private feed access. Fetches are cancelled when the app backgrounds, the layer is hidden, or connectivity is lost. Returned data remains only in memory during this app session and ages out of the map at 60 minutes. On resume, the user can refresh explicitly. The UI distinguishes occurrence time from last successful fetch, notes stale/failed/offline responses, and provides 10/30/60-minute filters. This bounded, user-triggered use follows DMI's mobile and fair-use guidance. Service timeliness and retention are not guaranteed by DMI; the app makes no alert or safety claim.

Blitzortung's public map is not a licensed raw point API; its [participant documentation](https://www.blitzortung.org/en/compendium.php) restricts raw-data access. EUMETSAT offers [free satellite lightning flashes](https://user.eumetsat.int/catalogue/EO%3AEUM%3ADAT%3A0691), but its Data Store requires [registration](https://user.eumetsat.int/resources/user-guides/data-registration-and-licensing) and netCDF processing; satellite flashes are also a different measurement from ground strokes. Neither source is silently substituted for DMI observations.

### Nearby lightning notifications (2026-09-25)

Rechecked [DMI terms](https://www.dmi.dk/friedata/dokumentation/terms-of-use):
mobile clients may not update while inactive and must avoid continuous updating.
Therefore native alerts currently evaluate explicit foreground requests only,
using a saved location and radius, at most 500 returned points, and a 15-minute
occurrence window. Requests cancel on background; no DMI worker is registered.
A separate provider/backend decision is needed for unattended monitoring.
Distances use the haversine formula; query bounding boxes bound a spherical cap.
The selected radius does not imply complete detection coverage. Notifications
credit DMI and open the details with CC BY 4.0 and source limitations. Dedupe
retains IDs/timestamps for an hour rather than storing raw point coordinates.
