"""Loads National Interior's starting content (from docs/company details) so the site is complete on day one.

    python manage.py seed_national                 # content + owner account
    python manage.py seed_national --owner-email you@example.com --owner-password "your-strong-password"

Safe to run again: rows are matched by slug/title and only created when missing
(use --reset-content to overwrite seeded rows with the defaults below).
"""

import secrets
from datetime import date, timedelta

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import Role, User
from apps.website.models import (
    BlogPost,
    Faq,
    HeroSlide,
    InstagramReel,
    MaterialProfile,
    ProcessStep,
    Project,
    Service,
    SiteSettings,
)

P = {
    "sage": "#7d8a6a", "sageD": "#5F7461", "oak": "#C49A6C", "teak": "#A8734A", "cream": "#efe6d6",
    "white": "#f8f4ec", "char": "#3b3631", "walnut": "#6b4a33", "blush": "#d8c3b1", "navy": "#3d4a5c",
}

SETTINGS = {
    # From the official letterpad (docs/brand/National_Interior_Letterpad.pdf)
    "phone": "+91 96296 97892",
    "phone_2": "+91 90252 47892",
    "whatsapp": "919629697892",
    "about_body": (
        "National Interior is a Podanur, Coimbatore–based interior studio working in two materials made for "
        "Tamil Nadu homes — UPVC and Polywood. Kitchens, wardrobes, windows, doors, TV units and complete home "
        "interiors, led personally by founder Azar S from the first conversation to the final handover."
    ),
    "about_story": (
        "National Interior was built on a simple idea: homes in Tamil Nadu need interiors that can handle water, "
        "termites and busy everyday use — and still look beautiful years later.\n\n"
        "That is why we work in UPVC and Polywood. Both are water- and termite-resistant, low-maintenance and made "
        "to measure. UPVC is our choice for kitchens, wet areas, windows and doors; Polywood — a lightweight "
        "PVC-based board — is ideal for kitchens, wardrobes, bathroom and utility storage and TV units.\n\n"
        "Owner Azar S leads projects personally and shares practical advice in Tamil on our Instagram — "
        "walkthroughs, before-and-afters and honest material demos — so homeowners can decide with confidence "
        "before they spend."
    ),
    "seo_description": (
        "UPVC and Polywood modular kitchens, wardrobes, windows & doors, TV units and full-home interiors from "
        "Podanur, Coimbatore — serving homes across Tamil Nadu."
    ),
}

HERO = [
    ("UPVC Modular Kitchen", "kitchen", {"layout": "L"}),
    ("Polywood Wardrobe", "wardrobe", {}),
    ("UPVC Windows & Doors", "windowArt", {}),
    ("TV Unit & Living", "home", {}),
]

SERVICES = [
    {
        "title": "UPVC Modular Kitchens", "slug": "upvc-modular-kitchens", "business_line": "UPVC", "category": "KITCHEN", "art": "kitchen",
        "short_description": "Moisture-ready kitchens with practical storage, clean finishes and layouts planned around how your family cooks.",
        "description": (
            "Kitchens see water, steam and daily masala cooking. Our UPVC kitchens use a body that does not absorb "
            "water and is not a food source for termites, so sink and wet zones stay sound for years. Every unit is "
            "made to your site measurements and planned around your routine — where the grinder sits, where the "
            "cylinder goes and how much you store."
        ),
        "highlights": ["Water-resistant body for sink and wet zones", "Termite-resistant — no treatment cycles", "Wipe-clean, low-maintenance surfaces", "Made to your exact measurements"],
        "options": ["L-shaped: Best for corners; adds an island in larger rooms", "Straight: Compact apartments and narrow kitchens", "Parallel: Two counters — great for two cooks", "U-shaped: Maximum storage and counter space"],
        "features": ["Tall pantry units", "Tandem & drawer systems", "Corner carousels", "Bottle pull-outs", "Cutlery organisers", "Loft storage"],
        "specs": ["Material: UPVC", "Layouts: L-shaped, straight, parallel, U-shaped", "Accessories: Storage accessories as per plan", "Brand / profile: To be confirmed", "Warranty: To be confirmed"],
    },
    {
        "title": "UPVC Wardrobes & Storage", "slug": "upvc-wardrobes-storage", "business_line": "UPVC", "category": "WARDROBE", "art": "wardrobe",
        "short_description": "Sliding, hinged and loft wardrobes with internal organisers sized to your room and the way you store.",
        "description": "Wardrobes planned around what you actually keep — sarees, school uniforms, suitcases and seasonal bedding — with lofts that use the full wall height.",
        "highlights": ["Sliding, hinged and loft options", "Internal organisers planned per family member", "Water- and termite-resistant", "Floor-to-ceiling storage"],
        "options": ["Sliding: Ideal where shutter swing space is limited", "Hinged: Full access to the interior; classic look", "Loft: Use the full wall height for long-term storage"],
        "features": ["Hanging zones", "Adjustable shelves", "Drawers", "Accessory trays", "Loft storage"],
        "specs": ["Material: UPVC", "Types: Sliding, hinged, loft", "Warranty: To be confirmed"],
    },
    {
        "title": "UPVC Windows & Doors", "slug": "upvc-windows-doors", "business_line": "UPVC", "category": "WINDOWS", "art": "windowArt",
        "short_description": "Casement, sliding, fixed and French profiles chosen for ventilation, light and everyday ease.",
        "description": "UPVC windows and doors that stay smooth through monsoons — chosen room by room for light, ventilation and ease of use.",
        "highlights": ["Weather-resistant profiles", "No rust, rot or termites", "Easy to clean", "Chosen for light and ventilation"],
        "options": ["Casement: Opens fully for maximum ventilation", "Sliding: Saves space in balconies and bedrooms", "Fixed: Light without opening — great for stairwells", "French doors: Wide openings to balconies and gardens", "Sliding doors: Large glass panels for living areas"],
        "features": [],
        "specs": ["Profile brand & series: To be confirmed", "Glass options: Single / double glazing — to be confirmed", "Hardware: To be confirmed", "Colours: White / wood-grain — to be confirmed", "Warranty: To be confirmed"],
    },
    {
        "title": "Full Home Interiors", "slug": "full-home-interiors", "business_line": "UPVC", "category": "FULL_HOME", "art": "home",
        "short_description": "Kitchen, bedrooms, TV units, utility and pooja units planned together — one team, one handover.",
        "description": "Doing up the whole home? We plan the kitchen, wardrobes, TV unit, utility and pooja units together so materials, colours and hardware match across rooms.",
        "highlights": ["One coordinated plan for every room", "UPVC and Polywood used where each fits best", "One accountable team", "Single handover"],
        "options": ["Kitchen: Modular kitchen in UPVC or Polywood", "Bedrooms: Wardrobes, lofts and dressing units", "Living: TV units, display and crockery units", "Utility & pooja: Wash-area storage and pooja units"],
        "features": [],
        "specs": ["Materials: UPVC and Polywood", "Rooms: Kitchen, bedrooms, living, utility, pooja"],
    },
    {
        "title": "Polywood Modular Kitchens", "slug": "polywood-modular-kitchens", "business_line": "POLYWOOD", "category": "KITCHEN", "art": "kitchen",
        "short_description": "Polywood cabinets with laminate and foil finishes — lightweight, water- and termite-resistant.",
        "description": "Polywood is a PVC-based board that resists water and termites while staying lightweight. Finished in laminates or foils, it gives a warm, furniture-like kitchen that is easy to live with.",
        "highlights": ["PVC-based board — water- and termite-resistant", "Lightweight cabinets", "Laminate and foil finishes", "Made to measure"],
        "options": ["L-shaped: Best for corners", "Straight: Compact kitchens", "Parallel: Two working counters", "U-shaped: Maximum storage"],
        "features": ["Drawer systems", "Cutlery organisers", "Bottle pull-outs", "Tall units", "Loft storage"],
        "specs": ["Material: Polywood (PVC-based board)", "Finishes: Laminate / foil", "Board brand / thickness: To be confirmed", "Warranty: To be confirmed"],
    },
    {
        "title": "Polywood Wardrobes", "slug": "polywood-wardrobes", "business_line": "POLYWOOD", "category": "WARDROBE", "art": "wardrobe",
        "short_description": "Sliding and hinged wardrobes, lofts and dressing units in water- and termite-resistant Polywood.",
        "description": "Bedroom storage in Polywood — sliding or hinged, with lofts and dressing units planned around your room.",
        "highlights": ["Sliding & hinged wardrobes", "Lofts and dressing units", "Water- and termite-resistant", "Lightweight shutters"],
        "options": ["Sliding: For compact bedrooms", "Hinged: Full interior access", "Loft: Long-term storage", "Dressing unit: Mirror, drawers and storage"],
        "features": ["Hanging zones", "Shelves", "Drawers", "Dressing mirror"],
        "specs": ["Material: Polywood", "Board brand / thickness: To be confirmed"],
    },
    {
        "title": "TV Units & Living Furniture", "slug": "tv-units-living-furniture", "business_line": "POLYWOOD", "category": "LIVING", "art": "home",
        "short_description": "TV units, display shelves, crockery and shoe units that keep the living room clutter-free.",
        "description": "Living-room storage designed around your TV size, wiring and display needs — with crockery and shoe units to match.",
        "highlights": ["TV units sized to your screen", "Display shelves", "Crockery units", "Shoe units"],
        "options": ["TV unit: Wall-mounted or floor-standing", "Display shelves: Open or glass-fronted", "Crockery unit: Dining-room storage", "Shoe unit: Entrance storage"],
        "features": [],
        "specs": ["Material: Polywood"],
    },
    {
        "title": "Bathroom & Utility Storage", "slug": "bathroom-utility-storage", "business_line": "POLYWOOD", "category": "BATHROOM", "art": "wardrobe",
        "short_description": "Vanity cabinets, utility and wash-area storage made for wet spaces.",
        "description": "Wet areas are where ordinary boards fail first. Our Polywood vanity and utility units are made for splashes and humidity.",
        "highlights": ["Vanity cabinets", "Utility & wash-area storage", "Made for wet spaces", "Easy to clean"],
        "options": ["Vanity cabinet: Under-basin storage", "Utility unit: Washing-machine and cleaning storage"],
        "features": [],
        "specs": ["Material: Polywood"],
    },
    {
        "title": "Pooja Units, Panelling & Office Interiors", "slug": "pooja-panelling-office", "business_line": "POLYWOOD", "category": "OTHER", "art": "home",
        "short_description": "Pooja units, wall panelling, partitions and office interiors.",
        "description": "Pooja units, decorative wall panelling, partitions and office interiors — finished to match the rest of your home or workspace.",
        "highlights": ["Pooja units", "Wall panelling", "Partitions", "Office interiors"],
        "options": [], "features": [], "specs": ["Material: Polywood"], "is_featured": False,
    },
]

MATERIALS = [
    {
        "name": "UPVC", "is_ours": True, "tagline": "Best for kitchens, wet areas, utility, windows & doors.",
        "rows": [
            {"label": "Moisture", "score": 5, "text": "The material itself does not absorb water — suited to wet kitchen areas."},
            {"label": "Termites", "score": 5, "text": "Not a food source for termites."},
            {"label": "Maintenance", "score": 4, "text": "Wipe-clean surfaces; no repolishing."},
            {"label": "Finishes", "score": 4, "text": "Wide range of laminate and wood-grain looks."},
            {"label": "Limits", "score": 3, "text": "Avoid direct high heat; heavy loads need reinforcement."},
            {"label": "Best suited for", "score": 0, "text": "Kitchens, wet areas, utility, windows & doors."},
        ],
        "advantages": ["Water-resistant", "Termite-resistant", "Low maintenance", "Consistent finish"],
        "limitations": ["Avoid direct high heat", "Heavy loads need reinforcement"],
    },
    {
        "name": "Polywood", "is_ours": True, "tagline": "Best for kitchens, wardrobes, bathroom & utility storage and TV units.",
        "rows": [
            {"label": "Moisture", "score": 5, "text": "PVC-based board — water-resistant."},
            {"label": "Termites", "score": 5, "text": "Termite-resistant."},
            {"label": "Weight", "score": 5, "text": "Lightweight — easy on hinges and walls."},
            {"label": "Finishes", "score": 4, "text": "Laminate and foil finishes."},
            {"label": "Limits", "score": 3, "text": "Avoid direct high heat; long shelves and heavy loads need proper thickness and support."},
            {"label": "Best suited for", "score": 0, "text": "Kitchens, wardrobes, bathroom & utility storage, TV units."},
        ],
        "advantages": ["Water-resistant", "Termite-resistant", "Lightweight", "Laminate / foil finishes"],
        "limitations": ["Avoid direct high heat", "Long shelves need proper thickness and support"],
    },
    {
        "name": "Plywood", "is_ours": False, "tagline": "The traditional choice — compared honestly.",
        "rows": [
            {"label": "Moisture", "score": 2, "text": "Depends on grade (MR/BWR/BWP) and edge sealing."},
            {"label": "Termites", "score": 2, "text": "Needs treated grades and care."},
            {"label": "Maintenance", "score": 3, "text": "Laminates hold well; edges need attention."},
            {"label": "Finishes", "score": 5, "text": "Very wide range, including veneers."},
            {"label": "Limits", "score": 3, "text": "Can swell if water reaches unsealed edges."},
            {"label": "Best suited for", "score": 0, "text": "Dry-area furniture, bedrooms, living rooms."},
        ],
        "advantages": [], "limitations": [],
    },
    {
        "name": "Aluminium", "is_ours": False, "tagline": "Common for utility areas — compared honestly.",
        "rows": [
            {"label": "Moisture", "score": 5, "text": "Does not absorb water."},
            {"label": "Termites", "score": 5, "text": "Not affected by termites."},
            {"label": "Maintenance", "score": 4, "text": "Low maintenance; check for dents."},
            {"label": "Finishes", "score": 3, "text": "Powder-coat or profile shutters."},
            {"label": "Limits", "score": 3, "text": "Can feel industrial; conducts heat and noise."},
            {"label": "Best suited for", "score": 0, "text": "Utility areas, partitions, frames."},
        ],
        "advantages": [], "limitations": [],
    },
]

PROCESS = [
    ("Consultation", "We listen to how you use your home, your must-haves and your budget — on WhatsApp, a call, or at our Podanur studio.", "Share photos of your space on WhatsApp to speed things up."),
    ("Site Visit & Measurement", "Our team visits to take accurate measurements and check walls, plumbing, electrical points and window openings.", "Plumbing and electrical positions are marked before design."),
    ("Design & Material Selection", "We prepare the layout and help you choose UPVC or Polywood, finishes, colours, hardware and accessories.", "You see finish samples in hand before finalising."),
    ("Quotation & Approval", "You receive a clear, itemised quotation. Work starts only after you approve.", "Every line item listed — no vague lump sums."),
    ("Manufacturing & Installation", "Units are fabricated to your measurements and installed by our own team.", "Installation timelines are shared up front."),
    ("Final Inspection & Handover", "We check alignment, hardware and finish with you, then hand over with care guidance.", "Snag list closed before final handover."),
]

FAQS = [
    ("UPVC", "Is UPVC fully waterproof?", "The UPVC body does not absorb water. Joints, hardware and installation quality also matter — we detail sink and wet areas carefully."),
    ("UPVC", "Will termites affect UPVC?", "UPVC is not a food source for termites, which is why it is popular in termite-prone homes."),
    ("UPVC", "Is UPVC strong enough for a kitchen?", "Yes, when correctly designed with suitable thickness and reinforcement. Heavy-load areas are planned specifically."),
    ("POLYWOOD", "What is Polywood?", "Polywood is a PVC-based board. It is water- and termite-resistant and lightweight, and is finished with laminates or foils — ideal for kitchens, wardrobes, bathroom and utility storage and TV units."),
    ("POLYWOOD", "UPVC or Polywood — which should I choose?", "UPVC is our pick for kitchens, wet areas, utility, windows and doors. Polywood suits kitchens, wardrobes, bathroom and utility storage and TV units. Many homes use both — we'll recommend room by room at the consultation."),
    ("GENERAL", "Can UPVC or Polywood go near the stove?", "Neither material should face direct high heat. We plan hob and chimney zones with the right clearances and heat-safe detailing."),
    ("GENERAL", "How do I clean it?", "A soft cloth with mild soap and water is usually enough. Avoid abrasive scrubbers."),
    ("PROCESS", "Do you work outside Coimbatore?", "Yes. We are based in Podanur, Coimbatore and take projects across Tamil Nadu."),
    ("PROCESS", "How is the price decided?", "After a site visit and measurement we share an itemised quotation based on your layout, material and accessories. Work starts only after you approve it."),
    ("PROCESS", "What warranty do you offer?", "Warranty details depend on the material and hardware chosen and will be listed in your quotation."),
]

PROJECTS = [
    ("L-Shaped Kitchen with Island", "KITCHEN", "UPVC", "upvc-modular-kitchens", "kitchen", {"layout": "L"}, "Sage upper cabinets, oak-finish base units and a breakfast island planned for a family of four.", True),
    ("Four-Panel Sliding Wardrobe", "WARDROBE", "UPVC", "upvc-wardrobes-storage", "wardrobe", {}, "Floor-to-loft wardrobe with hanging zones, drawers and a dedicated accessories shelf.", True),
    ("Living Room Casement Windows", "WINDOWS", "UPVC", "upvc-windows-doors", "windowArt", {}, "Full-height casement windows bringing garden light and cross-ventilation into the living space.", True),
    ("2BHK Complete Interiors", "FULL_HOME", "BOTH", "full-home-interiors", "home", {}, "TV unit, wardrobes, kitchen and storage delivered as one coordinated interior.", True),
    ("Straight Kitchen, Warm Evening Tones", "KITCHEN", "POLYWOOD", "polywood-modular-kitchens", "kitchen", {"layout": "Straight", "tone": "night", "upper": P["char"], "lower": P["walnut"]}, "A compact straight-line Polywood kitchen with charcoal uppers and walnut-finish base units.", True),
    ("Hinged Wardrobe with Loft", "WARDROBE", "POLYWOOD", "polywood-wardrobes", "wardrobe", {"a": P["sageD"], "b": P["white"]}, "Hinged Polywood shutters in sage and white with loft storage for seasonal items.", False),
    ("Teak-Finish TV Wall", "LIVING", "POLYWOOD", "tv-units-living-furniture", "home", {"acc": P["teak"]}, "A Polywood TV unit with display shelves and concealed wiring, finished in a warm teak laminate.", False),
    ("Villa Living & Storage", "FULL_HOME", "BOTH", "full-home-interiors", "home", {"acc": P["navy"]}, "Living-room storage and display units coordinated with bedroom wardrobes.", False),
    ("Parallel Kitchen for Two Cooks", "KITCHEN", "UPVC", "upvc-modular-kitchens", "kitchen", {"layout": "Parallel", "upper": P["white"], "lower": P["teak"]}, "Two working counters in ivory and teak finish with tall pantry storage.", False),
]

POSTS = [
    {
        "title": "UPVC vs Polywood vs plywood: what actually matters", "category": "Materials", "art": "material", "art_options": {},
        "excerpt": "Moisture, termites, weight, finishes and cost — a plain-language look at choosing cabinet material.",
        "body": (
            "Choosing a cabinet material is the single biggest decision in a kitchen or wardrobe project. Here is how we explain it to every family.\n\n"
            "## Water and humidity\n"
            "Tamil Nadu kitchens are wet places. UPVC does not absorb water, and Polywood is a PVC-based board that is also water-resistant. Plywood depends on its grade and on how well every edge is sealed.\n\n"
            "## Termites\n"
            "Neither UPVC nor Polywood is a food source for termites. Plywood needs treated grades and care.\n\n"
            "## Weight and strength\n"
            "Polywood is lightweight, which is kind to hinges and walls. Long shelves and heavy loads need the right thickness and support in both UPVC and Polywood — we plan these areas specifically.\n\n"
            "## So which one?\n"
            "- UPVC: kitchens, wet areas, utility, windows and doors\n"
            "- Polywood: kitchens, wardrobes, bathroom and utility storage, TV units\n"
            "- Many homes use both, room by room"
        ),
    },
    {
        "title": "Planning an L-shaped kitchen for a Tamil Nadu home", "category": "Kitchens", "art": "kitchen", "art_options": {"layout": "L"},
        "excerpt": "Work triangle, storage zones and where the grinder and cylinder should go.",
        "body": (
            "An L-shaped kitchen uses a corner well and leaves the rest of the room open. A few decisions make it work every day.\n\n"
            "## Start with the work triangle\n"
            "Keep the sink, hob and refrigerator within a few steps of each other, without a tall unit blocking the path.\n\n"
            "## Plan the grinder and cylinder\n"
            "Give the wet grinder its own counter space near a socket, and plan a ventilated cylinder space away from the sink.\n\n"
            "## Use the corner\n"
            "- Corner carousels or blind-corner pull-outs\n"
            "- Tall pantry units at the end of a run\n"
            "- Lofts for things you use a few times a year"
        ),
    },
    {
        "title": "Keeping UPVC and Polywood interiors looking new", "category": "Maintenance", "art": "wardrobe", "art_options": {},
        "excerpt": "Simple cleaning routines and hardware care for kitchens and wardrobes.",
        "body": (
            "UPVC and Polywood are low-maintenance, but a little care keeps them looking new for years.\n\n"
            "## Everyday cleaning\n"
            "Wipe with a soft cloth and mild soap. Avoid steel scrubbers and harsh powders that scratch laminates.\n\n"
            "## Around the hob\n"
            "Neither material likes direct high heat. Use the chimney, and keep hot vessels off shutters and edges.\n\n"
            "## Hardware\n"
            "- Tighten hinge screws if a shutter drops\n"
            "- Keep channels of drawers free of crumbs\n"
            "- Do not overload long shelves"
        ),
    },
]

POSTS += [
    {
        "title": "What is Polywood? A homeowner's guide", "category": "Materials", "art": "wardrobe", "art_options": {"a": P["oak"], "b": P["white"]},
        "excerpt": "A PVC-based board that resists water and termites while staying light — and where it works best in your home.",
        "body": (
            "Polywood is one of the two materials we work in. Many families haven't heard of it before their first visit, so here is a plain explanation.\n\n"
            "## What it is\n"
            "Polywood is a PVC-based board. Because it is made from PVC rather than wood layers, it does not soak up water and termites do not feed on it.\n\n"
            "## Why families choose it\n"
            "- Water-resistant — suited to kitchens, vanities and wash areas\n"
            "- Termite-resistant — no treatment cycles\n"
            "- Lightweight — easier on hinges, channels and walls\n"
            "- Finished in laminates or foils, so it can look warm and furniture-like\n\n"
            "## Where we use it\n"
            "Kitchens, wardrobes and dressing units, TV and living-room units, bathroom vanities and utility storage, pooja units and wall panelling.\n\n"
            "## What to keep in mind\n"
            "Like UPVC, Polywood should not face direct high heat. Long shelves and heavy loads need the right board thickness and support — we plan these spots specifically at the design stage."
        ),
    },
    {
        "title": "Your first site visit: what to expect", "category": "Process", "art": "home", "art_options": {},
        "excerpt": "How to prepare for the measurement visit, what we check, and what happens after we leave.",
        "body": (
            "The site visit is step two of our six-step process, and it shapes everything that follows. Here is how to get the most from it.\n\n"
            "## Before we arrive\n"
            "- Share photos of the space on WhatsApp if you can\n"
            "- Note any appliances you plan to keep or buy — fridge, chimney, washing machine\n"
            "- Think about what you store today and what never seems to fit\n\n"
            "## During the visit\n"
            "We take accurate measurements and check walls, plumbing points, electrical points and window openings. Plumbing and electrical positions are marked before design starts, so the layout works with your house rather than against it.\n\n"
            "## After the visit\n"
            "We prepare the layout and help you choose between UPVC and Polywood, finishes, colours and hardware. You then receive a clear, itemised quotation — work starts only after you approve it."
        ),
    },
    {
        "title": "Planning a wardrobe that actually fits your family", "category": "Wardrobes", "art": "wardrobe", "art_options": {"a": P["sageD"], "b": P["white"]},
        "excerpt": "Sliding or hinged, loft or no loft, and how to divide the inside for sarees, uniforms and suitcases.",
        "body": (
            "A wardrobe should be planned around what you store, not just the size of the wall.\n\n"
            "## Sliding or hinged?\n"
            "Sliding shutters save space in compact bedrooms where a door swing would hit the bed. Hinged shutters give full access to the inside and suit larger rooms.\n\n"
            "## Use the full height\n"
            "A loft above the wardrobe holds suitcases, seasonal bedding and festival items you use a few times a year.\n\n"
            "## Divide the inside by person\n"
            "- Long hanging for sarees and formal wear\n"
            "- Short hanging for shirts and school uniforms\n"
            "- Adjustable shelves for folded clothes\n"
            "- Drawers for innerwear and accessories\n\n"
            "## Material\n"
            "Both UPVC and Polywood wardrobes resist moisture and termites — useful in ground-floor rooms and homes near the coast."
        ),
    },
]

REELS = [
    ("Kitchen walkthrough", "kitchen", {"layout": "L"}),
    ("Before & after", "before", {}),
    ("UPVC vs Polywood demo", "material", {}),
    ("Wardrobe install", "wardrobe", {}),
    ("Azar's tips", "home", {}),
    ("Completed project", "windowArt", {}),
]


class Command(BaseCommand):
    help = "Load National Interior's starting website content and an owner account."

    def add_arguments(self, parser):
        parser.add_argument("--owner-email", default="admin@nationalinterior.in")
        parser.add_argument("--owner-password", default=None, help="Leave out to generate a random one (printed once)")
        parser.add_argument("--owner-name", default="Azar S")
        parser.add_argument("--reset-content", action="store_true", help="Overwrite seeded rows with defaults")

    @transaction.atomic
    def handle(self, *args, **opts):
        reset = opts["reset_content"]

        def upsert(model, lookup, values):
            if reset:
                obj, created = model.objects.update_or_create(**lookup, defaults=values)
            else:
                obj, created = model.objects.get_or_create(**lookup, defaults=values)
            return obj, created

        site = SiteSettings.load()
        for key, value in SETTINGS.items():
            if reset or not getattr(site, key):
                setattr(site, key, value)
        site.save()

        for i, (caption, art, options) in enumerate(HERO):
            upsert(HeroSlide, {"caption": caption}, {"art": art, "art_options": options, "order": i})

        services = {}
        for i, data in enumerate(SERVICES):
            data = {**data}
            slug = data.pop("slug")
            data.setdefault("is_featured", True)
            obj, _ = upsert(Service, {"slug": slug}, {**data, "order": i})
            services[slug] = obj

        for i, data in enumerate(MATERIALS):
            upsert(MaterialProfile, {"name": data["name"]}, {**{k: v for k, v in data.items() if k != "name"}, "order": i})

        for i, (title, description, tip) in enumerate(PROCESS):
            upsert(ProcessStep, {"title": title}, {"description": description, "tip": tip, "order": i})

        for i, (topic, question, answer) in enumerate(FAQS):
            upsert(Faq, {"question": question}, {"answer": answer, "topic": topic, "order": i})

        for i, (title, cat, line, service, art, options, summary, featured) in enumerate(PROJECTS):
            upsert(
                Project,
                {"title": title},
                {
                    "category": cat, "business_line": line, "service": services.get(service), "art": art, "art_options": options,
                    "summary": summary, "location": "Location to be added", "is_featured": featured, "is_sample": True, "order": i,
                    "brief": "Describe the homeowner's requirements, the challenges of the space and why this material was chosen. Use only verified details shared with permission.",
                    "solution": summary,
                },
            )

        for i, post in enumerate(POSTS):
            upsert(BlogPost, {"title": post["title"]}, {**{k: v for k, v in post.items() if k != "title"}, "published_on": date(2026, 11, 2) - timedelta(days=i * 6), "order": i})

        for i, (title, art, options) in enumerate(REELS):
            upsert(InstagramReel, {"title": title}, {"art": art, "art_options": options, "url": site.instagram_url, "order": i})

        email = opts["owner_email"].lower()
        if not User.objects.filter(email=email).exists():
            password = opts["owner_password"] or secrets.token_urlsafe(9)
            User.objects.create_superuser(email=email, password=password, full_name=opts["owner_name"], role=Role.OWNER)
            self.stdout.write(self.style.WARNING(f"Owner account created: {email} / {password}  (save it now and change it after first login)"))

        self.stdout.write(self.style.SUCCESS("National Interior content is ready."))
