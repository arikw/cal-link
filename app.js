// cal-link: one event or task in the link's #fragment (never sent to any server), shown with the ways to add it.
// The fragment: base64url of UTF-8 lines. An event: "1", title, date YYYYMMDD, start HHMM or "", end HHMM or "",
// location or "". A task: "2", title, due date YYYYMMDD or "", due time HHMM or "", notes or "".
// Shorter: "3" (event) and "4" (task) are the same lines in a compact encoding: a byte below 0x80 is that ASCII
// character, 0xE0–0xFA is a Hebrew letter (א–ת), and 0xFF is followed by one character in UTF-8 (anything else,
// emoji included). Hebrew then takes one byte a letter instead of two.
// "#~" before the base64url: the bytes are compressed with raw DEFLATE (worth it only for longer texts).
// Times are local to Asia/Jerusalem. Text goes in with textContent only. English, or Hebrew with ?he (or ?lang=he).
"use strict";
(async () => {
  const TZ = "Asia/Jerusalem";
  const $ = (id) => document.getElementById(id);

  // The language: English, or Hebrew with ?he (also ?lang=he) before the #.
  const q = new URLSearchParams(location.search);
  const LANG = (q.get("lang") || (q.has("he") ? "he" : "")).toLowerCase() === "he" ? "he" : "en";
  const T = {
    en: {
      titleEvent: "Add to calendar", titleTask: "Add to tasks", choicesEvent: "Add to…", choicesTask: "Add to tasks…",
      phoneEvent: "Phone calendar", phoneEventHint: "Opens \"new event\" in your calendar app, already filled in",
      phoneTask: "Phone tasks app", phoneTaskHint: "Opens \"new task\" in your tasks app, already filled in",
      googleHint: "Android with a Google account, or in the browser",
      icsEvent: "Calendar file (.ics)", icsEventHint: "Thunderbird, Apple Calendar on iPhone and Mac, any calendar program",
      icsTask: "Task file (.ics)", icsTaskHint: "A tasks app on the phone, Thunderbird on the computer, any task program",
      outlookHint: "Outlook.com or Microsoft 365, in the browser",
      copy: "Copy the text", copyHint: "To paste into any tasks or notes app", copied: "Copied ✓", copyFail: "Could not copy",
      autoOpening: "Opening in the app…", autoHint: "Touch the screen to stop and stay here",
      autoStopped: "Staying here", autoStoppedHint: "Pick one below",
      autoOpened: "Opened in the app", autoOpenedHint: "Didn't open? Tap the button below",
      bad: "This link is incomplete. Ask for the message again.",
      footEvent: "The event's details are only in the link itself: this page neither keeps nor sends them. Only the button you pick passes them on.",
      footTask: "The task's details are only in the link itself: this page neither keeps nor sends them. Only the button you pick passes them on.",
      allDay: "all day", noDue: "No due date", taskTile: "Task", due: (d) => `Due ${d}`, overdue: "⚠️ Overdue",
      day: (x) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(x.day),
      month: (x) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short" }).format(x.day),
    },
    he: {
      titleEvent: "הוספה ליומן", titleTask: "הוספה למשימות", choicesEvent: "להוסיף ל…", choicesTask: "להוסיף למשימות…",
      phoneEvent: "יומן הטלפון", phoneEventHint: "פותח \"אירוע חדש\" באפליקציית היומן שלך, כבר ממולא",
      phoneTask: "אפליקציית המשימות בטלפון", phoneTaskHint: "פותח \"משימה חדשה\" באפליקציית המשימות שלך, כבר ממולאת",
      googleHint: "אנדרואיד עם חשבון Google, או בדפדפן",
      icsEvent: "קובץ יומן (\u200e.ics)", icsEventHint: "Thunderbird, Apple Calendar באייפון ובמק, וכל תוכנת יומן",
      icsTask: "קובץ משימה (\u200e.ics)", icsTaskHint: "אפליקציית משימות בטלפון, Thunderbird במחשב, וכל תוכנת משימות",
      outlookHint: "Outlook.com או Microsoft 365, בדפדפן",
      copy: "העתקת הטקסט", copyHint: "להדבקה בכל אפליקציית משימות או פתקים", copied: "הועתק ✓", copyFail: "לא הצלחתי להעתיק",
      autoOpening: "פותח באפליקציה…", autoHint: "נגיעה במסך עוצרת, והדף נשאר",
      autoStopped: "נשארים בדף", autoStoppedHint: "אפשר לבחור למטה",
      autoOpened: "נפתח באפליקציה", autoOpenedHint: "לא נפתח? אפשר ללחוץ על הכפתור למטה",
      bad: "הקישור הזה לא שלם. בקש את ההודעה מחדש.",
      footEvent: "פרטי האירוע נמצאים רק בקישור עצמו: הדף לא שומר אותם ולא שולח אותם. רק הכפתור שתבחר מעביר אותם הלאה.",
      footTask: "פרטי המשימה נמצאים רק בקישור עצמו: הדף לא שומר אותם ולא שולח אותם. רק הכפתור שתבחר מעביר אותם הלאה.",
      allDay: "כל היום", noDue: "בלי תאריך יעד", taskTile: "משימה", due: (d) => `עד ${d}`, overdue: "⚠️ עבר המועד",
      // "יום שלישי, 15 בדצמבר 2026"
      day: (x) => { const f = (o) => new Intl.DateTimeFormat("he-IL", { timeZone: "UTC", ...o }).format(x.day);
        return `${f({ weekday: "long" })}, ${x.d} ב${f({ month: "long" })} ${x.y}`; },
      month: (x) => new Intl.DateTimeFormat("he-IL", { timeZone: "UTC", month: "long" }).format(x.day),
    },
  }[LANG];
  document.documentElement.lang = LANG;
  document.documentElement.dir = LANG === "he" ? "rtl" : "ltr";
  const text = (id, t) => { $(id).textContent = t; };
  // the texts that are the same for an event and a task (the rest is set below, by kind)
  for (const [id, k] of [["google-hint", "googleHint"], ["outlook-hint", "outlookHint"], ["copy-name", "copy"],
    ["copy-hint", "copyHint"], ["auto-text", "autoOpening"], ["auto-hint", "autoHint"], ["bad", "bad"],
    ["choices-title", "choicesEvent"], ["phone-name", "phoneEvent"], ["phone-hint", "phoneEventHint"],
    ["ics-name", "icsEvent"], ["ics-hint", "icsEventHint"], ["foot", "footEvent"]]) text(id, T[k]);
  document.title = T.titleEvent;
  const pad = (n) => String(n).padStart(2, "0");

  const utf8 = new TextDecoder("utf-8", { fatal: true });
  function unpack(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length;) {
      const b = bytes[i];
      if (b < 0x80) { out += String.fromCharCode(b); i++; }
      else if (b >= 0xe0 && b <= 0xfa) { out += String.fromCharCode(0x05d0 + b - 0xe0); i++; }
      else if (b === 0xff) {
        const lead = bytes[i + 1], n = lead >= 0xf0 ? 4 : lead >= 0xe0 ? 3 : lead >= 0xc0 ? 2 : 1;
        out += utf8.decode(bytes.subarray(i + 1, i + 1 + n)); i += 1 + n;
      } else throw new Error("bad byte");
    }
    return out;
  }

  // The fragment's bytes. "#~…" means they were squeezed with raw DEFLATE (no header, no checksum) before base64url;
  // the maker uses it only when it comes out shorter.
  async function fragmentBytes(hash) {
    const zipped = hash.startsWith("#~");
    const b64 = hash.replace(/^#~?/, "").replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(b64 + "===".slice((b64.length + 3) % 4)), (c) => c.charCodeAt(0));
    if (!zipped) return bytes;
    const out = new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")));
    return new Uint8Array(await out.arrayBuffer());
  }

  function decode(bytes) {
    try {
      const compact = bytes[0] === 0x33 || bytes[0] === 0x34; // "3" or "4"
      const [v, title, date, start, end, where] = (compact ? unpack(bytes) : utf8.decode(bytes)).split("\n");
      const task = v === "2" || v === "4";
      if (!["1", "2", "3", "4"].includes(v) || !title) return null;
      const hm = (x) => (/^\d{4}$/.test(x || "") && +x.slice(0, 2) < 24 && +x.slice(2) < 60 ? [+x.slice(0, 2), +x.slice(2)] : null);
      if (task && !date) return { task, title: title.slice(0, 200), notes: (end || "").slice(0, 1000) };
      if (!/^\d{8}$/.test(date || "")) return null;
      const y = +date.slice(0, 4), m = +date.slice(4, 6), d = +date.slice(6, 8);
      const day = new Date(Date.UTC(y, m - 1, d));
      if (day.getUTCMonth() !== m - 1) return null;
      if (task) return { task, title: title.slice(0, 200), y, m, d, day, start: hm(start), notes: (end || "").slice(0, 1000) };
      return { title: title.slice(0, 200), y, m, d, day, start: hm(start), end: hm(end), where: (where || "").slice(0, 200) };
    } catch { return null; }
  }

  // The UTC instant of a wall-clock time in Asia/Jerusalem (the offset found with Intl, so summer time is right).
  function instant(y, m, d, h, mi) {
    const guess = Date.UTC(y, m - 1, d, h, mi);
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric",
      month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(guess))
      .map((p) => [p.type, +p.value]));
    const asLocal = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
    return new Date(guess - (asLocal - guess));
  }

  const e = decode(await fragmentBytes(location.hash).catch(() => new Uint8Array()));
  if (!e) { $("bad").hidden = false; return; }
  const utc = (t) => t.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const localHm = (hm) => `${pad(hm[0])}:${pad(hm[1])}`;
  const esc = (t) => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const icsFile = (name, lines) => {
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//cal-link//HE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      ...lines, "END:VCALENDAR", ""].join("\r\n");
    $("go-ics").href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    $("go-ics").download = name;
  };
  const dayText = T.day;

  // On Android, open the phone's app by itself after a few seconds; any touch, key or scroll stops it and the page
  // stays. Once per link in this tab, so coming back with "back" does not open it again.
  const autoOpen = () => {
    const key = `opened:${location.hash}`, WAIT = 3000;
    try { if (sessionStorage.getItem(key)) return; } catch { /* storage off: still fine */ }
    const box = $("auto");
    box.hidden = false;
    box.style.setProperty("--wait", `${WAIT}ms`);
    const stops = ["pointerdown", "touchstart", "keydown", "wheel"];
    const stop = () => {
      clearTimeout(timer);
      stops.forEach((t) => removeEventListener(t, stop, true));
      box.classList.add("stopped");
      text("auto-text", T.autoStopped);
      text("auto-hint", T.autoStoppedHint);
    };
    const timer = setTimeout(() => {
      stops.forEach((t) => removeEventListener(t, stop, true));
      try { sessionStorage.setItem(key, "1"); } catch { /* ignore */ }
      box.classList.add("stopped");
      text("auto-text", T.autoOpened);
      text("auto-hint", T.autoOpenedHint);
      location.href = $("go-phone").href;
    }, WAIT);
    stops.forEach((t) => addEventListener(t, stop, { capture: true, passive: true }));
  };

  // a task: an .ics file with a VTODO (TaskDav, Thunderbird, Apple Reminders through Calendar...), or copy the text
  if (e.task) {
    document.title = `${e.title} · ${T.titleTask}`;
    text("choices-title", T.choicesTask);
    $("title").textContent = e.title;
    if (e.y) {
      $("tile-month").textContent = T.month(e);
      $("tile-day").textContent = String(e.d);
      $("when").textContent = T.due(dayText(e)) + (e.start ? ` · \u2066${localHm(e.start)}\u2069` : "");
      // past due: the time, or the end of the day when there is none
      const dueAt = e.start ? instant(e.y, e.m, e.d, ...e.start) : instant(e.y, e.m, e.d, 23, 59);
      if (dueAt < new Date()) { $("late").hidden = false; $("late").textContent = T.overdue; }
    } else {
      $("tile-month").textContent = T.taskTile;
      $("tile-day").textContent = "✓";
      $("when").textContent = T.noDue;
    }
    if (e.notes) { $("where").hidden = false; $("where").textContent = e.notes; }
    for (const id of ["go-google", "go-outlook"]) $(id).hidden = true;
    text("ics-name", T.icsTask);
    text("ics-hint", T.icsTaskHint);
    const due = !e.y ? [] : e.start ? [`DUE:${utc(instant(e.y, e.m, e.d, ...e.start))}`] : [`DUE;VALUE=DATE:${e.y}${pad(e.m)}${pad(e.d)}`];
    icsFile("task.ics", ["BEGIN:VTODO", `UID:${crypto.randomUUID()}@cal-link`, `DTSTAMP:${utc(new Date())}`, ...due,
      `SUMMARY:${esc(e.title)}`, ...(e.notes ? [`DESCRIPTION:${esc(e.notes)}`] : []), "STATUS:NEEDS-ACTION", "END:VTODO"]);
    // the phone's tasks app (Android): an "insert task" intent; TaskDav takes it, filled in, saved only on its save
    if (/Android/i.test(navigator.userAgent)) {
      const s = (k, v) => `S.${k}=${encodeURIComponent(v)};`;
      const dueMs = !e.y ? "" : e.start ? `l.due=${instant(e.y, e.m, e.d, ...e.start).getTime()};` : `l.due=${e.day.getTime()};B.allDay=true;`;
      $("go-phone").href = "intent:#Intent;action=android.intent.action.INSERT;type=vnd.android.cursor.item/task;" +
        s("title", e.title) + (e.notes ? s("description", e.notes) : "") + dueMs + "end";
      text("phone-name", T.phoneTask);
      text("phone-hint", T.phoneTaskHint);
      $("go-phone").hidden = false;
      autoOpen();
    }
    $("go-copy").hidden = false;
    $("go-copy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(e.notes ? `${e.title}\n${e.notes}` : e.title); text("copy-hint", T.copied); }
      catch { text("copy-hint", T.copyFail); }
    });
    text("foot", T.footTask);
    $("event").hidden = false;
    $("choices").hidden = false;
    return;
  }

  // the times
  let begin, finish;
  if (e.start) {
    begin = instant(e.y, e.m, e.d, ...e.start);
    finish = e.end ? instant(e.y, e.m, e.d, ...e.end) : new Date(begin.getTime() + 3600e3);
    if (finish <= begin) finish = new Date(begin.getTime() + 3600e3);
  }
  const ymd = `${e.y}${pad(e.m)}${pad(e.d)}`;
  const next = new Date(e.day.getTime() + 86400e3);
  const ymdNext = `${next.getUTCFullYear()}${pad(next.getUTCMonth() + 1)}${pad(next.getUTCDate())}`;

  // the card
  document.title = `${e.title} · ${T.titleEvent}`;
  $("title").textContent = e.title;
  $("tile-month").textContent = T.month(e);
  $("tile-day").textContent = String(e.d);
  const dayName = dayText(e);
  // the hours in a left-to-right island, so "18:30–20:00" isn't flipped by the Hebrew around it
  $("when").textContent = e.start ? `${dayName} · \u2066${localHm(e.start)}${e.end ? `–${localHm(e.end)}` : ""}\u2069` : `${dayName} · ${T.allDay}`;
  if (e.where) { $("where").hidden = false; $("where").textContent = `📍 ${e.where}`; }
  $("event").hidden = false;
  $("choices").hidden = false;

  // 1. the phone's calendar app (Android): the standard "insert event" intent, opened by the browser
  if (/Android/i.test(navigator.userAgent)) {
    const s = (k, v) => `S.${k}=${encodeURIComponent(v)};`;
    const t0 = e.start ? begin.getTime() : e.day.getTime(), t1 = e.start ? finish.getTime() : next.getTime();
    $("go-phone").href = "intent:#Intent;action=android.intent.action.INSERT;type=vnd.android.cursor.item/event;" +
      s("title", e.title) + (e.where ? s("eventLocation", e.where) : "") + `l.beginTime=${t0};l.endTime=${t1};` +
      (e.start ? "" : "B.allDay=true;S.eventTimezone=UTC;") + "end";
    $("go-phone").hidden = false;
    autoOpen();
  }

  // 2. Google Calendar
  const g = new URLSearchParams({ action: "TEMPLATE", text: e.title,
    dates: e.start ? `${utc(begin)}/${utc(finish)}` : `${ymd}/${ymdNext}` });
  if (e.where) g.set("location", e.where);
  $("go-google").href = `https://calendar.google.com/calendar/render?${g}`;

  // 3. an .ics file (Thunderbird, Apple Calendar, any calendar program)
  icsFile("event.ics", ["BEGIN:VEVENT", `UID:${crypto.randomUUID()}@cal-link`, `DTSTAMP:${utc(new Date())}`,
    ...(e.start ? [`DTSTART:${utc(begin)}`, `DTEND:${utc(finish)}`] : [`DTSTART;VALUE=DATE:${ymd}`, `DTEND;VALUE=DATE:${ymdNext}`]),
    `SUMMARY:${esc(e.title)}`, ...(e.where ? [`LOCATION:${esc(e.where)}`] : []), "END:VEVENT"]);

  // 4. Outlook (outlook.live.com also forwards Microsoft 365 accounts)
  const iso = (t) => t.toISOString().replace(/\.\d{3}/, "");
  const o = new URLSearchParams({ path: "/calendar/action/compose", rru: "addevent", subject: e.title,
    startdt: e.start ? iso(begin) : `${e.y}-${pad(e.m)}-${pad(e.d)}`,
    enddt: e.start ? iso(finish) : `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}` });
  if (!e.start) o.set("allday", "true");
  if (e.where) o.set("location", e.where);
  $("go-outlook").href = `https://outlook.live.com/calendar/0/action/compose?${o}`;
})();
