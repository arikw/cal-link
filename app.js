// cal-link: one event or task in the link's #fragment (never sent to any server), shown with the ways to add it.
// The fragment: base64url of UTF-8 lines. An event: "1", title, date YYYYMMDD, start HHMM or "", end HHMM or "",
// location or "". A task: "2", title, due date YYYYMMDD or "", due time HHMM or "", notes or "".
// Times are local to Asia/Jerusalem. Text goes in with textContent only.
"use strict";
(() => {
  const TZ = "Asia/Jerusalem";
  const DAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
  const MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, "0");

  function decode(hash) {
    try {
      const b64 = hash.replace(/^#/, "").replace(/-/g, "+").replace(/_/g, "/");
      const bytes = Uint8Array.from(atob(b64 + "===".slice((b64.length + 3) % 4)), (c) => c.charCodeAt(0));
      const [v, title, date, start, end, where] = new TextDecoder("utf-8", { fatal: true }).decode(bytes).split("\n");
      const task = v === "2";
      if ((v !== "1" && !task) || !title) return null;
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

  const e = decode(location.hash);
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
  const dayText = (x) => `יום ${DAYS[x.day.getUTCDay()]}, ${x.d} ב${MONTHS[x.m - 1]} ${x.y}`;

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
      $("auto-text").textContent = "נשארים בדף";
      $("auto-hint").textContent = "אפשר לבחור למטה";
    };
    const timer = setTimeout(() => {
      stops.forEach((t) => removeEventListener(t, stop, true));
      try { sessionStorage.setItem(key, "1"); } catch { /* ignore */ }
      box.classList.add("stopped");
      $("auto-text").textContent = "נפתח באפליקציה";
      $("auto-hint").textContent = "לא נפתח? אפשר ללחוץ על הכפתור למטה";
      location.href = $("go-phone").href;
    }, WAIT);
    stops.forEach((t) => addEventListener(t, stop, { capture: true, passive: true }));
  };

  // a task: an .ics file with a VTODO (TaskDav, Thunderbird, Apple Reminders through Calendar...), or copy the text
  if (e.task) {
    document.title = `${e.title} · הוספה למשימות`;
    document.querySelector("#choices h2").textContent = "להוסיף למשימות…";
    $("title").textContent = e.title;
    if (e.y) {
      $("tile-month").textContent = MONTHS[e.m - 1];
      $("tile-day").textContent = String(e.d);
      $("when").textContent = `עד ${dayText(e)}` + (e.start ? ` · \u2066${localHm(e.start)}\u2069` : "");
    } else {
      $("tile-month").textContent = "משימה";
      $("tile-day").textContent = "✓";
      $("when").textContent = "בלי תאריך יעד";
    }
    if (e.notes) { $("where").hidden = false; $("where").textContent = e.notes; }
    for (const id of ["go-google", "go-outlook"]) $(id).hidden = true;
    $("ics-name").textContent = "קובץ משימה (\u200e.ics)";
    $("ics-hint").textContent = "TaskDav בטלפון, Thunderbird במחשב, וכל תוכנת משימות";
    const due = !e.y ? [] : e.start ? [`DUE:${utc(instant(e.y, e.m, e.d, ...e.start))}`] : [`DUE;VALUE=DATE:${e.y}${pad(e.m)}${pad(e.d)}`];
    icsFile("task.ics", ["BEGIN:VTODO", `UID:${crypto.randomUUID()}@cal-link`, `DTSTAMP:${utc(new Date())}`, ...due,
      `SUMMARY:${esc(e.title)}`, ...(e.notes ? [`DESCRIPTION:${esc(e.notes)}`] : []), "STATUS:NEEDS-ACTION", "END:VTODO"]);
    // the phone's tasks app (Android): an "insert task" intent; TaskDav takes it, filled in, saved only on its save
    if (/Android/i.test(navigator.userAgent)) {
      const s = (k, v) => `S.${k}=${encodeURIComponent(v)};`;
      const dueMs = !e.y ? "" : e.start ? `l.due=${instant(e.y, e.m, e.d, ...e.start).getTime()};` : `l.due=${e.day.getTime()};B.allDay=true;`;
      $("go-phone").href = "intent:#Intent;action=android.intent.action.INSERT;type=vnd.android.cursor.item/task;" +
        s("title", e.title) + (e.notes ? s("description", e.notes) : "") + dueMs + "end";
      $("phone-name").textContent = "אפליקציית המשימות בטלפון";
      $("phone-hint").textContent = "פותח \"משימה חדשה\" באפליקציית המשימות שלך, כבר ממולאת";
      $("go-phone").hidden = false;
      autoOpen();
    }
    $("go-copy").hidden = false;
    $("go-copy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(e.notes ? `${e.title}\n${e.notes}` : e.title); $("copy-hint").textContent = "הועתק ✓"; }
      catch { $("copy-hint").textContent = "לא הצלחתי להעתיק"; }
    });
    document.querySelector(".foot").textContent = "פרטי המשימה נמצאים רק בקישור עצמו: הדף לא שומר אותם ולא שולח אותם. רק הכפתור שתבחר מעביר אותם הלאה.";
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
  document.title = `${e.title} · הוספה ליומן`;
  $("title").textContent = e.title;
  $("tile-month").textContent = MONTHS[e.m - 1];
  $("tile-day").textContent = String(e.d);
  const dayName = dayText(e);
  // the hours in a left-to-right island, so "18:30–20:00" isn't flipped by the Hebrew around it
  $("when").textContent = e.start ? `${dayName} · \u2066${localHm(e.start)}${e.end ? `–${localHm(e.end)}` : ""}\u2069` : `${dayName} · כל היום`;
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
