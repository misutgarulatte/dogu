# Browser tools

Each tool is a single HTML file with inline CSS and JavaScript.

## dmtc-checkin.html

Printable DMTC check-in boards. Boards are saved in the browser's local storage and can be exported as PNG.

Link: <https://misutgarulatte.github.io/dogu/html/dmtc-checkin.html>.

## pdfize.html

Converts Word, PowerPoint and Hangul files (`.docx`, `.pptx`, `.doc`, `.ppt`, `.hwp`, `.hwpx`) to PDF in the browser. Files stay on the device. Choose a file, optionally enter pages such as `1,3,5-8`, and convert. The first conversion downloads about 90 MB, plus about 12 MB for HWP.

Uses LibreOffice (WebAssembly), and rhwp to read HWP. `pdfize-sw.js` must be served next to it; it adds the cross-origin isolation headers that LibreOffice needs.

Link: <https://misutgarulatte.github.io/dogu/html/pdfize.html>.
