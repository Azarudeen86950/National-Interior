def settings_module(default):
    """The settings module named in backend/.env (DJANGO_SETTINGS_MODULE=...), else `default`.

    Read before Django starts, so `manage.py` on the server uses production settings when .env says so.
    """
    import os
    from pathlib import Path

    if os.environ.get("DJANGO_SETTINGS_MODULE"):
        return os.environ["DJANGO_SETTINGS_MODULE"]
    env_file = Path(__file__).resolve().parents[2] / ".env"
    if env_file.exists():
        for line in env_file.read_text().splitlines():
            key, _, value = line.partition("=")
            if key.strip() == "DJANGO_SETTINGS_MODULE" and value.strip():
                return value.strip().strip("'\"")
    return default
