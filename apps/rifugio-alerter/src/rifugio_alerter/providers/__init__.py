"""Availability providers: one adapter per hut booking system."""

from rifugio_alerter.providers import (  # noqa: F401  (registers adapters)
    bsuedtirol,
    bukly,
    lagazuoi,
    planyo,
)
from rifugio_alerter.providers.base import (
    Availability,
    Provider,
    SelfTest,
    get_provider,
    register,
)

__all__ = ["Availability", "Provider", "SelfTest", "get_provider", "register"]
