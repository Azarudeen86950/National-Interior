import pytest
from django.core.cache import cache


@pytest.fixture(autouse=True)
def _reset_throttles():
    """Login / form rate limits are stored in the cache; start every test with a clean slate."""
    cache.clear()
    yield
    cache.clear()
