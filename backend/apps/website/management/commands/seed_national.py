"""Loads National Interior's starting content (from docs/company details) so the site is complete on day one.

    python manage.py seed_national                 # content + owner account
    python manage.py seed_national --owner-email you@example.com --owner-password "your-strong-password"

Safe to run again: rows are matched by slug/title and only created when missing
(use --reset-content to overwrite seeded rows with the defaults below).
"""

import secrets

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import Role, User
from apps.website.models import (
    Faq,
    HeroSlide,
    MaterialProfile,
    ProcessStep,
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

        email = opts["owner_email"].lower()
        if not User.objects.filter(email=email).exists():
            password = opts["owner_password"] or secrets.token_urlsafe(9)
            User.objects.create_superuser(email=email, password=password, full_name=opts["owner_name"], role=Role.OWNER)
            self.stdout.write(self.style.WARNING(f"Owner account created: {email} / {password}  (save it now and change it after first login)"))

        self.stdout.write(self.style.SUCCESS("National Interior content is ready."))
