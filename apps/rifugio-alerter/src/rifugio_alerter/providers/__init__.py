"""Availability providers: one adapter per hut booking system."""

from rifugio_alerter.providers import bsuedtirol, bukly, lagazuoi  # noqa: F401  (registers adapters)
from rifugio_alerter.providers.base import (
    Availability,
    Provider,
    SelfTest,
    get_provider,
    register,
)

__all__ = ["Availability", "Provider", "SelfTest", "get_provider", "register"]
