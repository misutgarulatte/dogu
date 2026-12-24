#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = []
# ///
"""Extract one month's 접촉/전도/영접/연결 reports from a chat CSV.

Prints one tab-separated line per report: date, 접촉, 전도, 영접, 연결.
The matching CSV rows go to stderr first, to check the counts against.
"""

import argparse
import csv
import re
import sys
import unicodedata
from datetime import datetime

METRICS = ("접촉", "전도", "영접", "연결")

COUNT_RE = re.compile(r"(접촉|전도|영접|연결)\s*[:：]?\s*(\d+(?:,\d{3})*)")


def parse_month(text):
    """Turn MM, YY-MM or YYYY-MM into (year or None, month)."""
    match = re.fullmatch(r"(?:(\d{4}|\d{2})-)?(\d{1,2})", text)
    if not match or not 1 <= int(match[2]) <= 12:
        raise argparse.ArgumentTypeError(
            f"{text!r} is not a month; use MM, YY-MM or YYYY-MM"
        )
    year = int(match[1]) if match[1] else None
    if year is not None and year < 100:
        year += 2000
    return year, int(match[2])


def parse_reports(message):
    """Return the reports in a message. Each 접촉 count starts a new one."""
    reports = []
    for metric, number in COUNT_RE.findall(message):
        if metric == "접촉":
            reports.append({})
        if reports:
            reports[-1][metric] = int(number.replace(",", ""))
    return reports


def warn(text):
    print(f"warning: {text}", file=sys.stderr)


def read_messages(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames or []
        missing = {"Date", "Message"} - set(fieldnames)
        if missing:
            sys.exit(f"error: {path} has no {' or '.join(sorted(missing))} column")

        messages, bad_dates = [], 0
        for row in reader:
            try:
                date = datetime.strptime(row["Date"] or "", "%Y-%m-%d %H:%M:%S")
            except ValueError:
                bad_dates += 1
                continue
            messages.append((date, row))
    if bad_dates:
        warn(f"skipped {bad_dates} rows whose Date is not YYYY-MM-DD HH:MM:SS")
    return fieldnames, messages


def main():
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("path", help="chat CSV with Date and Message columns")
    parser.add_argument(
        "month",
        nargs="?",
        type=parse_month,
        help="MM, YY-MM or YYYY-MM; MM alone means that month in the latest year "
        "in the file (default: current month)",
    )
    parser.add_argument(
        "--rows",
        action="store_true",
        help="print only the matching CSV rows, to stdout",
    )
    args = parser.parse_args()

    try:
        fieldnames, messages = read_messages(args.path)
    except UnicodeDecodeError:
        sys.exit(f"error: {args.path} is not UTF-8")
    except OSError as error:
        sys.exit(f"error: {error}")

    year, month = args.month or (None, datetime.now().month)
    if year is None:
        year = max((date.year for date, _ in messages), default=datetime.now().year)

    rows, counts = [], []
    for date, row in messages:
        if (date.year, date.month) != (year, month):
            continue
        # Some exports store Hangul as separate letters.
        reports = parse_reports(unicodedata.normalize("NFC", row["Message"] or ""))
        if reports:
            rows.append(row)
        for report in reports:
            values = (report.get(metric, 0) for metric in METRICS)
            counts.append((f"{date.month}/{date.day}", *values))

    if not rows:
        warn(f"no reports found for {year}-{month:02d}")

    writer = csv.DictWriter(
        sys.stdout if args.rows else sys.stderr, fieldnames=fieldnames
    )
    if rows or args.rows:
        writer.writeheader()
        writer.writerows(rows)
    if not args.rows:
        sys.stderr.flush()
        for line in counts:
            print(*line, sep="\t")


if __name__ == "__main__":
    main()
