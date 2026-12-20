# Tasks

- [x] Add missing numbered ESV passages beside Scripture references without changing outline numbering, nesting, or teaching text; verified real ESV passages, three unchanged outline points, repeat-click safety, and saving/reopening in Edit and Reader.

- [x] Add a Smart View override that sends every Scripture selection containing more than one verse to Document View. Verified reference ranges and numbered verses live on presenter and audience, confirmed a single verse with two sentences remains a slide, and passed all 28 tests with a clean build.

- [x] Add Smart view beside Document View: selections of two sentences or fewer use Sermon Slide and longer selections use Document View. Verified one-, two-, and three-sentence highlights live on presenter and audience as a temporary test user, confirmed the audience has no mode controls, and passed all 23 tests with a clean build.

- [x] Fix Document View live zoom, Fit, Full size and Compact audience updates; verified signed-in presenter controls on a separate 1920×1080 audience window, with two regression tests and no page errors.

- [x] Preserve verse numbers across Scripture search, Fill, Context, Next Verse, and ESV conversion; verified actual ESV Ephesians 4:1–6 numbers in Reader and after saving/reopening, with five passing tests.

- [x] Add accurate ESV labels and question marks to note conversion.
- [x] Verify abbreviated references and repeated conversion remain safe.
- [x] Add one-click header Go Live with Reader preparation and audience window.
- [x] Verify live startup, late audience joins, and fullscreen fallback.
- [x] Add saved Quick Live settings with secondary-screen and fullscreen defaults.
- [x] Verify screen selection rules, saved settings, permission fallback, and authenticated live startup. Physical second-screen placement and automatic fullscreen require a supported browser with screen access; unavailable in the single-screen test environment.
- [x] Prevent secondary-screen launches from falling back silently to the main display; verified setup gating on the real note, fresh-window target coordinates with simulated displays, and eight passing tests. Physical second-screen placement remains unavailable in the test environment.
- [x] Make Next Verse follow clicked passages with a nearby action and persistent consecutive insertion in Edit/Reader/Live.
- [x] Verify real ESV Matthew 7:12 → 7:13 → 7:14 in Edit and → 7:15 → 7:16 in Reader, unchanged scroll position, unrelated-click sequence persistence, and saved reload on an authenticated temporary note; remove the test note afterward. Four navigation tests pass and latest preview build is clean.