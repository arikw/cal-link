# cal-link

A one-page site (GitHub Pages: https://arikw.github.io/cal-link/) that shows one event (or task) and offers the ways to add it
to a calendar: the phone's calendar app (Android intent), Google Calendar, an `.ics` file (Thunderbird, Apple
Calendar) and Outlook.

The event rides in the link's `#fragment`, which browsers never send to a server: GitHub only serves the static files.
The fragment is base64url of UTF-8 lines: `1`, title, date `YYYYMMDD`, start `HHMM` or empty, end `HHMM` or empty,
location or empty; times are local to Asia/Jerusalem.

A task uses the same page: lines `2`, title, due date `YYYYMMDD` or empty, due time `HHMM` or empty, notes or empty.
It offers an `.ics` file with a VTODO (TaskDav on the phone, Thunderbird) and copying the text.

Any program can make these links: build the lines, encode them, and append them after `#`.
