"""`python -m rifugio_alerter.selftest_cli` - probe every known hut's site; exit 1 on failure.

Hits the live websites, so it is not part of `nx test`. Run it by hand (`nx run
rifugio-alerter:selftest`) or from a scheduled job to notice when a site has changed.
"""

import asyncio
import sys

from rifugio_alerter.presets import PRESETS
from rifugio_alerter.selftest import probe


async def main() -> int:
    failed = 0
    for key, hut in PRESETS.items():
        result = await probe(hut.provider, hut.url)
        failed += not result.ok
        print(f"{'OK  ' if result.ok else 'FAIL'} {key:11} [{hut.provider}] {result.detail}")
    print(f"\n{len(PRESETS) - failed}/{len(PRESETS)} healthy")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
