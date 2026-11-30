#!/usr/bin/env python
import os
import sys


def main():
    from config.settings import settings_module

    os.environ["DJANGO_SETTINGS_MODULE"] = settings_module("config.settings.dev")
    from django.core.management import execute_from_command_line

    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
