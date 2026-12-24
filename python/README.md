# Python scripts

Each script is a single file that declares its own dependencies. Run it with `uv run python/<script>.py`.

## outreach_stats.py

Extracts one month's 접촉/전도/영접/연결 reports from a chat CSV with `Date` and `Message` columns. Prints one tab-separated line per report, ready to paste into a spreadsheet. The matching rows go to stderr, so you can check the counts against them.

```sh
uv run python/outreach_stats.py chat.csv            # current month, latest year in the file
uv run python/outreach_stats.py chat.csv 25-12      # also 12 or 2025-12
uv run python/outreach_stats.py chat.csv 11 --rows  # only the matching rows, to stdout
```
