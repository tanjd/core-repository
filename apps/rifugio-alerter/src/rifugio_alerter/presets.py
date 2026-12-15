"""Known huts: short names usable as `/watch <name> <date> <party>`."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Hut:
    title: str
    provider: str  # provider spec, see providers/base.get_provider
    url: str  # human booking page, sent in alerts (and the host source for Bukly)


PRESETS: dict[str, Hut] = {
    "lagazuoi": Hut(
        "Rifugio Lagazuoi", "lagazuoi", "https://rifugiolagazuoi.com/IT/disponibilita.php"
    ),
    "scotoni": Hut("Rifugio Scotoni", "bukly", "https://scotoni.bukly.com/booking?freeSearch=1"),
    "colgallina": Hut(
        "Rifugio Col Gallina", "bukly", "https://rifugiocolgallina.bukly.com/booking"
    ),
    "fanes": Hut("Rifugio Fanes", "bsuedtirol:13308", "https://www.rifugiofanes.com/prenota"),
    # Dormitory: each guest books their own bed, so guests are sent as separate rooms.
    "lavarella": Hut(
        "Rifugio Lavarella", "bsuedtirol:13004:split", "https://lavarella.it/en/book-online"
    ),
    "fodara": Hut("Rifugio Fodara Vedla", "bsuedtirol:12869", "https://www.fodara.it/en#q9ShPDKO"),
    "pederue": Hut(
        "Albergo Rifugio Pederü", "bsuedtirol:10716", "https://www.pederue.it/en#Y7D0a11V"
    ),
    # Planyo lists each room as its own calendar; the adapter sums free beds across all rooms.
    "biella": Hut(
        "Rifugio Biella",
        "planyo:67368",
        "https://www.planyo.com/booking.php?calendar=67368&mode=resource_list",
    ),
}
