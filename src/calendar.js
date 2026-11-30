/**
 * THE CALENDAR PAGE
 *
 * While `ready` is false, the Calendar page shows a short "coming soon" note.
 *
 * The calendar (same format every year): 14 portrait sheets
 *   cover · January … December · back
 * Each month sheet has the photo on the top half and the dates on the bottom half.
 *
 * When the calendar is finished, Nithin's calendar maker produces a folder
 * called "website" with exactly these files:
 *     cover.jpg, 01.jpg … 12.jpg, back.jpg
 *     VNK_Calendar_<year>.pdf          (light version)
 *     VNK_Calendar_<year>_print.pdf    (print quality)
 *   1. Copy them all into public/calendar/
 *   2. Check the year and the two file sizes below
 *   3. Update the 14 lines under "places" (the words shown under each sheet)
 *   4. Set ready: true and publish
 */
const YEAR = 2027;

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

export const CALENDAR = {
  year: YEAR,
  ready: true,

  pdf: `VNK_Calendar_${YEAR}.pdf`,            // light version: phones, WhatsApp, screens
  pdfSize: "4 MB",
  printPdf: `VNK_Calendar_${YEAR}_print.pdf`, // print quality ("" = hide the link)
  printSize: "20 MB",

  // The words shown under each sheet in the page-turning viewer (readable on phones).
  // Keep these the same as the captions in the calendar maker's calendar.json.
  places: [
    "Albrechtsburg at blue hour · Meissen, Saxony",           // cover
    "Northern lights over the city · Chemnitz, Saxony",       // January
    "Winter in the Ore Mountains · Oberwiesenthal, Saxony",   // February
    "Neuschwanstein Castle · Schwangau, Bavaria",             // March
    "Hungarian Parliament · Budapest, Hungary",               // April
    "Zwinger at night · Dresden, Saxony",                     // May
    "Matthias Church · Budapest, Hungary",                    // June
    "Geroldsee and the Karwendel mountains · Bavaria",        // July
    "Semperoper at night · Dresden, Saxony",                  // August
    "Dusk on the Elbe · Dresden, Saxony",                     // September
    "Burg Kriebstein · Kriebstein, Saxony",                   // October
    "Thai-Sala, Westpark · Munich, Bavaria",                  // November
    "Plönlein · Rothenburg ob der Tauber, Bavaria",           // December
    "",                                                       // back
  ],

  // A small red dot next to "Calendar" in the menu tells visitors it is new.
  // It switches itself off on this date (year, month, day).
  newUntil: [YEAR, 1, 31],
};

CALENDAR.pages = [
  { file: "cover.jpg", label: "Cover", slug: "cover" },
  ...MONTHS.map((m, i) => ({ file: `${String(i + 1).padStart(2, "0")}.jpg`, label: `${m} ${YEAR}`, short: m, slug: m.toLowerCase() })),
  { file: "back.jpg", label: "The photographs", slug: "back" },
].map((p, i) => ({ ...p, place: CALENDAR.places[i] || "" }));
