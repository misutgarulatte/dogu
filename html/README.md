# Browser tools

Each tool is a single HTML file with inline CSS and JavaScript.

## dmtc-checkin.html

Printable DMTC check-in boards. Boards are saved in the browser's local storage and can be exported as PNG.

Link: <https://misutgarulatte.github.io/dogu/html/dmtc-checkin.html>.

## pdfize.html

Converts Word, PowerPoint and Hangul files (`.docx`, `.pptx`, `.doc`, `.ppt`, `.hwp`, `.hwpx`) to PDF in the browser. Files stay on the device. Choose a file, optionally enter pages such as `1,3,5-8`, and convert. The first conversion downloads about 90 MB, plus about 12 MB for HWP.

Uses LibreOffice (WebAssembly), and rhwp to read HWP. `pdfize-sw.js` must be served next to it; it adds the cross-origin isolation headers that LibreOffice needs.

Link: <https://misutgarulatte.github.io/dogu/html/pdfize.html>.

## chat-to-calendar.html

Turns a Korean chat message such as `다음주 월욜 11시에 다 같이 회의해요` into a draft event or reminder. Check the draft, then save it to Apple Calendar or Reminders. Dates are read by plain rules on the device. "Read with AI" is optional: it sends the message to your own [chat-to-calendar service](../cloudflare/chat-to-calendar/README.md) for better titles and to understand a whole conversation. Enter its URL and key in Settings (•••).

With the service set up, you can also add or paste up to four screenshots of a chat. They are sent only when you tap "Read with AI", and never saved. The text it reads replaces them in the message box, so you can check it. If the chat shows a date line such as `2026년 12월 31일 목요일`, `내일` counts from that date.

A time without 오전 or 오후 means evening from 1시 to 8시, and morning from 9시. A reminder without a time is set to 09:00, or in an hour if it is for today.

Link: <https://misutgarulatte.github.io/dogu/html/chat-to-calendar.html>.

### Shortcut setup

Saving goes through an Apple shortcut. Make it once, on a Mac or an iPhone, and iCloud syncs it to the other.

1. In Shortcuts, create a shortcut named exactly `Chat to Calendar`.
2. Add **Get Dictionary from Input**. Set its input to **Shortcut Input**. If a "Receive" line appears, leave it at the top.
3. Add **Get Dictionary Value**: get the value for `kind` in the dictionary from step 2. Do the same five more times, for `title`, `start`, `end`, `location` and `notes`. Rename each result to its key, so they are easy to pick below.
4. Add **If** `kind` **is** `timed`. Inside it, add **Add New Event** with title `title`, start `start`, end `end`, location `location` and notes `notes`. Leave All Day off. Delete **Otherwise**.
5. Below **End If**, add **If** `kind` **is** `allday`, with the same **Add New Event** but All Day on.
6. Below that, add **If** `kind` **is** `task`. Inside it, add **Add New Reminder** with `title`, an alert at the time `start`, and notes `notes`.
7. In each of the three add actions, choose the iCloud calendar or list to save to, and turn off **Show Compose Sheet** if it is there.

To check it, save one timed event, one event lasting several days, and one reminder. The first run asks for permission.
