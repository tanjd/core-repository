"""Provider interface and registry."""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date
from typing import Protocol


@dataclass(frozen=True)
class Availability:
    """Result of one check. `available` is None when the result is unknown (error/changed page)."""

    available: bool | None
    detail: str = ""


@dataclass(frozen=True)
class SelfTest:
    """Result of a structural health probe against the live site."""

    ok: bool
    detail: str = ""


class Provider(Protocol):
    """Checks whether a hut has space for `party_size` on `night`."""

    async def check(self, url: str, night: date, party_size: int) -> Availability: ...

    async def selftest(self, url: str) -> SelfTest:
        """Verify the site still has the structure `check` relies on, whether or not any night
        is free (so a sold-out hut is healthy but a changed page/API is not)."""
        ...


_REGISTRY: dict[str, Callable[..., Provider]] = {}


def register(name: str) -> Callable[[Callable[..., Provider]], Callable[..., Provider]]:
    def decorator(factory: Callable[..., Provider]) -> Callable[..., Provider]:
        _REGISTRY[name] = factory
        return factory

    return decorator


def get_provider(spec: str) -> Provider:
    """Build a provider from a spec like `lagazuoi` or `bsuedtirol:13004:split`.

    The part before the first `:` selects the adapter; the rest are positional string args
    passed to its factory (e.g. a property id and options).
    """
    name, *args = spec.split(":")
    try:
        factory = _REGISTRY[name]
    except KeyError:
        raise ValueError(f"Unknown provider {name!r}; known: {sorted(_REGISTRY)}") from None
    return factory(*args)
