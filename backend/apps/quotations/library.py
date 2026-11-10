"""Common rooms and items for interior quotations — offered as tap-to-add choices in the editor.

Rates are left for the team to fill in (they depend on the site), except in demo data.
"""

ROOMS = ["Kitchen", "Master bedroom", "Bedroom 2", "Kids bedroom", "Living room", "Dining", "Pooja room", "Utility", "Bathroom", "Windows & doors", "Office"]

# (description, specification, unit, typical rate used only for demo data)
ITEMS = {
    "Kitchen": [
        ("Base cabinets", "UPVC carcass, laminate shutters, soft-close hinges", "rft", 1850),
        ("Wall cabinets", "UPVC carcass, laminate shutters", "rft", 1450),
        ("Tall pantry unit", "With pull-out baskets", "nos", 24000),
        ("Loft above wall cabinets", "UPVC, laminate shutters", "sq.ft", 650),
        ("Corner carousel", "Stainless steel, 270°", "nos", 9500),
        ("Tandem drawers", "Soft-close, with cutlery organiser", "nos", 6800),
        ("Bottle pull-out", "150 mm, stainless steel", "nos", 3900),
    ],
    "Bedroom": [
        ("Sliding wardrobe", "Polywood, laminate finish, soft-close channel", "sq.ft", 1450),
        ("Hinged wardrobe", "Polywood, laminate finish", "sq.ft", 1250),
        ("Wardrobe loft", "Polywood, laminate finish", "sq.ft", 950),
        ("Dressing unit with mirror", "Polywood, with drawers", "nos", 16500),
        ("Study table", "Polywood, with overhead shelf", "nos", 14500),
    ],
    "Living room": [
        ("TV unit", "Polywood, wall-mounted, concealed wiring", "set", 38500),
        ("Wall panelling", "Polywood fluted panels", "sq.ft", 520),
        ("Crockery unit", "Polywood with glass shutters", "nos", 28000),
        ("Shoe rack", "Polywood, ventilated shutters", "nos", 11500),
    ],
    "Pooja room": [("Pooja unit", "Polywood with jaali doors and drawer", "nos", 22000)],
    "Utility": [("Utility / washing-machine unit", "UPVC, water-resistant", "rft", 1650)],
    "Bathroom": [("Vanity cabinet", "Polywood, water-resistant, with basin cut-out", "nos", 14500)],
    "Windows & doors": [
        ("Casement window", "UPVC profile, 5 mm toughened glass", "sq.ft", 780),
        ("Sliding window", "UPVC profile, with mesh", "sq.ft", 690),
        ("French door", "UPVC profile, toughened glass", "sq.ft", 1150),
        ("Sliding door", "UPVC, 2-track", "sq.ft", 980),
    ],
    "Office": [("Workstation", "Polywood with modesty panel", "nos", 18500), ("Partition", "Polywood panel", "sq.ft", 480)],
}

ROOM_GROUP = {"Master bedroom": "Bedroom", "Bedroom 2": "Bedroom", "Kids bedroom": "Bedroom", "Dining": "Living room"}

# Which rooms a service usually needs, by work category.
ROOMS_FOR_CATEGORY = {
    "KITCHEN": ["Kitchen"],
    "WARDROBE": ["Master bedroom", "Bedroom 2"],
    "WINDOWS": ["Windows & doors"],
    "FULL_HOME": ["Kitchen", "Master bedroom", "Living room", "Pooja room"],
    "LIVING": ["Living room"],
    "BATHROOM": ["Bathroom", "Utility"],
    "OTHER": ["Pooja room", "Living room"],
}

PAYMENT_PRESETS = [
    ("50 / 40 / 10", [("Advance on order confirmation", 50), ("Before installation (material ready)", 40), ("On completion and handover", 10)]),
    ("60 / 30 / 10", [("Advance on order confirmation", 60), ("Before installation", 30), ("On handover", 10)]),
    ("70 / 30", [("Advance on order confirmation", 70), ("On completion and handover", 30)]),
    ("100% advance", [("Full payment on order confirmation", 100)]),
]


def items_for_room(room):
    return ITEMS.get(room) or ITEMS.get(ROOM_GROUP.get(room, ""), [])


def as_options():
    return {
        "rooms": ROOMS,
        "items": {room: [{"description": d, "specification": s, "unit": u} for d, s, u, _ in items_for_room(room)] for room in ROOMS},
        "payment_presets": [{"label": label, "stages": [{"label": a, "percent": b} for a, b in stages]} for label, stages in PAYMENT_PRESETS],
    }
