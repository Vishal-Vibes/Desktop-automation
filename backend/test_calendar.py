"""Manual Google Calendar connectivity smoke test.

This file is deliberately safe to collect under pytest: it performs no network
request or OAuth flow when imported. Run it directly only on a configured
machine when you intentionally want to inspect live calendar events.
"""

from calendar_module.calendar_service import get_upcoming_events


def main() -> None:
    events = get_upcoming_events()
    print("\nUpcoming Calendar Events:\n")
    if not events:
        print("No events found.")
        return
    for event in events:
        print("Event:", event.get("summary", "No title"))


if __name__ == "__main__":
    main()
