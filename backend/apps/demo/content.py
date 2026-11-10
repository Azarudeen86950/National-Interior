"""Dummy content for the showcase. Every name, number and review here is fictional and marked as demo."""

from apps.crm.models import FollowUp, Lead, LeadActivity

SETTINGS = {
    "email": "demo@nationalinterior.example",
    "address": "Demo address — 12, Sample Street, Podanur, Coimbatore, Tamil Nadu 641023",
    "business_hours": "Mon–Sat, 9:30 am – 7:00 pm · Sunday by appointment",
    "map_link": "https://maps.google.com/?q=Podanur,Coimbatore",
    "map_embed_url": "https://maps.google.com/maps?q=Podanur%2C%20Coimbatore&t=&z=14&ie=UTF8&iwloc=&output=embed",
    "year_established": 2016,
    "stat_projects": 240,
    "stat_years": 9,
    "stat_clients": 210,
}

PROJECTS = [
    {
        "title": "Teak & Ivory L-Kitchen, Saravanampatti", "category": "KITCHEN", "business_line": "UPVC", "service": "upvc-modular-kitchens", "palette": "light-teak",
        "location": "Saravanampatti, Coimbatore", "property_type": "3BHK apartment",
        "summary": "A bright L-shaped UPVC kitchen with a breakfast counter for a working couple who cook every morning.",
        "brief": "The old plywood shutters under the sink had swollen within four years. The family wanted something that would survive daily washing and still look warm.",
        "solution": "UPVC carcasses throughout, light-teak laminate shutters, a tall pantry beside the fridge and a corner carousel for vessels.",
        "highlights": ["Corner carousel for heavy vessels", "Tall pantry with pull-outs", "Breakfast counter seating two", "Dedicated grinder bay"],
        "is_featured": True,
    },
    {
        "title": "Walnut Polywood Wardrobes, RS Puram", "category": "WARDROBE", "business_line": "POLYWOOD", "service": "polywood-wardrobes", "palette": "walnut",
        "location": "RS Puram, Coimbatore", "property_type": "Independent house",
        "summary": "Floor-to-loft sliding wardrobes in two bedrooms of a 25-year-old ground-floor home.",
        "brief": "Termites had damaged the old wooden wardrobes twice. The owners wanted a permanent fix without heavy shutters.",
        "solution": "Lightweight Polywood sliding wardrobes with walnut laminate, sarees on long hanging, and lofts for festival items.",
        "highlights": ["Termite-resistant Polywood", "Long hanging for sarees", "Full-height lofts", "Soft sliding channels"],
        "is_featured": True,
    },
    {
        "title": "Monsoon-proof Windows, Pollachi Villa", "category": "WINDOWS", "business_line": "UPVC", "service": "upvc-windows-doors", "palette": None,
        "location": "Pollachi", "property_type": "Villa",
        "summary": "Casement and sliding UPVC windows across a farmhouse villa, chosen for cross-ventilation.",
        "brief": "Wooden frames were warping every monsoon and letting in water at the sills.",
        "solution": "UPVC casement windows in bedrooms, wide sliders to the verandah and French doors to the garden.",
        "highlights": ["12 windows, 2 French doors", "Cross-ventilation planned per room", "No more swelling at the sills"],
        "is_featured": True,
    },
    {
        "title": "Complete 2BHK Interiors, Peelamedu", "category": "FULL_HOME", "business_line": "BOTH", "service": "full-home-interiors", "palette": "teak",
        "location": "Peelamedu, Coimbatore", "property_type": "2BHK apartment",
        "summary": "Kitchen in UPVC, wardrobes and TV unit in Polywood — one plan, one team, one handover.",
        "brief": "A young family moving into a new apartment wanted every room done before the housewarming.",
        "solution": "UPVC kitchen and utility, Polywood wardrobes, TV unit, pooja unit and shoe rack, all in a coordinated teak palette.",
        "highlights": ["Kitchen, 2 wardrobes, TV unit, pooja unit", "Coordinated finishes across rooms", "Handed over before the housewarming"],
        "is_featured": True,
    },
    {
        "title": "Sage Vanity & Utility, Tiruppur", "category": "BATHROOM", "business_line": "POLYWOOD", "service": "bathroom-utility-storage", "palette": "sage",
        "location": "Tiruppur", "property_type": "Independent house",
        "summary": "Polywood vanity cabinets in two bathrooms and a wash-area unit for the washing machine.",
        "brief": "Particle-board vanities had crumbled from constant splashing.",
        "solution": "Water-resistant Polywood vanities with a sage finish and a utility unit with detergent storage above the machine.",
        "highlights": ["Splash-proof vanities", "Washing-machine utility unit", "Easy-clean finish"],
        "is_featured": False,
    },
    {
        "title": "Charcoal TV Wall, Erode", "category": "LIVING", "business_line": "POLYWOOD", "service": "tv-units-living-furniture", "palette": "charcoal",
        "location": "Erode", "property_type": "Villa",
        "summary": "A full-wall Polywood TV unit with fluted panelling, display niches and concealed wiring.",
        "brief": "The family wanted a living room that felt finished, with all wires hidden.",
        "solution": "Fluted Polywood wall panelling, floating TV console and lit display niches either side.",
        "highlights": ["Concealed wiring", "Fluted wall panelling", "Lit display niches"],
        "is_featured": False,
    },
]

REVIEWS = [
    {"client_name": "Demo — Priya R.", "location": "Saravanampatti", "service_label": "UPVC kitchen", "rating": 5,
     "quote": "We were tired of swollen shutters under the sink. Two monsoons later the new kitchen looks exactly like handover day."},
    {"client_name": "Demo — Karthik S.", "location": "RS Puram", "service_label": "Polywood wardrobes", "rating": 5,
     "quote": "Azar explained honestly why Polywood suited our ground-floor rooms. The lofts alone cleared half our clutter."},
    {"client_name": "Demo — Meena V.", "location": "Pollachi", "service_label": "UPVC windows", "rating": 5,
     "quote": "Every window was measured twice and the fitting was neat. No more water at the sills this rainy season."},
    {"client_name": "Demo — Arun & Divya", "location": "Peelamedu", "service_label": "Full home interiors", "rating": 5,
     "quote": "Kitchen, wardrobes and TV unit were all ready before our housewarming. The itemised quote made budgeting easy."},
    {"client_name": "Demo — Lakshmi N.", "location": "Tiruppur", "service_label": "Bathroom vanity", "rating": 4,
     "quote": "Good finish and very easy to clean. Installation took one extra day, but the team kept us informed throughout."},
    {"client_name": "Demo — Rahul M.", "location": "Erode", "service_label": "TV unit", "rating": 5,
     "quote": "The fluted wall turned our plain living room into the best room in the house. All the wires are hidden."},
]

POSTS = [
    {"title": "Demo: 5 kitchen storage ideas for small apartments", "category": "Kitchens", "scene": "kitchen", "art": "kitchen", "read_minutes": 4,
     "excerpt": "Tall units, corner carousels and lofts that make a compact kitchen feel twice its size.",
     "body": "Small kitchens need storage that works vertically and into the corners.\n\n## Go tall\nA tall pantry unit beside the fridge holds more than three base cabinets.\n\n## Use the corners\n- Corner carousels for heavy vessels\n- Blind-corner pull-outs for rarely used items\n\n## Lofts for the rest\nFestival vessels and bulk groceries live above, out of the way."},
    {"title": "Demo: How we plan a TV wall with hidden wiring", "category": "Living", "scene": "living", "art": "home", "read_minutes": 3,
     "excerpt": "Conduits, sockets and set-top boxes — planned before the panelling goes up.",
     "body": "A clean TV wall starts with the wiring plan, not the finish.\n\n## Mark the points first\nWe fix the TV height, sockets and set-top box position before panelling.\n\n## Leave access\n- A removable panel behind the TV\n- Ventilated space for routers and boxes\n\n## Then finish\nPolywood panelling and floating consoles hide everything neatly."},
]

TEAM = [
    {"email": "manager.demo@nationalinterior.example", "full_name": "Demo Manager — Suresh K", "phone": "+91 90000 11111", "role": "MANAGER"},
    {"email": "staff.demo@nationalinterior.example", "full_name": "Demo Staff — Kavya P", "phone": "+91 90000 22222", "role": "STAFF"},
]

FIRST_NAMES = ["Priya", "Karthik", "Meena", "Arun", "Divya", "Lakshmi", "Rahul", "Saranya", "Vignesh", "Deepa", "Senthil", "Anitha",
               "Prakash", "Kavitha", "Ramesh", "Nithya", "Gokul", "Revathi", "Bala", "Sangeetha", "Hari", "Janani", "Mohan", "Swathi"]
LAST_NAMES = ["Raman", "Subramanian", "Krishnan", "Murugan", "Venkatesh", "Natarajan", "Sundaram", "Rajan", "Kumar", "Shankar", "Gopal", "Selvam"]
LOCATIONS = ["Podanur, Coimbatore", "Saravanampatti, Coimbatore", "RS Puram, Coimbatore", "Peelamedu, Coimbatore", "Singanallur, Coimbatore",
             "Kuniyamuthur, Coimbatore", "Vadavalli, Coimbatore", "Tiruppur", "Pollachi", "Erode", "Salem", "Madurai", "Trichy", "Chennai"]
BUDGETS = ["Under ₹1 lakh", "₹1–3 lakh", "₹3–6 lakh", "₹6 lakh+", "Not sure yet", ""]
TIMELINES = ["Within a month", "1–3 months", "Just exploring", "After Diwali", "Before Pongal"]
MESSAGES = [
    "Looking for {service} for our new flat. Possession next month.",
    "Old kitchen shutters are swollen near the sink. Want {service}.",
    "Please share a rough estimate for {service}. Can send photos on WhatsApp.",
    "Saw your reel on Instagram. Interested in {service}.",
    "Need {service} for a ground-floor bedroom — termite problem in the old one.",
    "Want to compare UPVC and Polywood options for {service}.",
    "",
]
LOST_REASONS = ["Budget too high for now", "Chose a local carpenter", "Project postponed", "Went with plywood", "No response after quotation"]
SOURCE_WEIGHTS = [(Lead.Source.WEBSITE, 9), (Lead.Source.ASSISTANT, 5), (Lead.Source.WHATSAPP, 6), (Lead.Source.INSTAGRAM, 7),
                  (Lead.Source.PHONE, 4), (Lead.Source.REFERRAL, 4), (Lead.Source.WALK_IN, 2)]

K = LeadActivity.Kind
STAGE_NOTES = {
    Lead.Status.CONTACTED: [(K.CALL, "Called — explained UPVC vs Polywood, customer will share photos."), (K.WHATSAPP, "Sent brochure and sample photos on WhatsApp.")],
    Lead.Status.SITE_VISIT: [(K.VISIT, "Site visit done. Measurements taken; plumbing point needs shifting 6 inches."), (K.VISIT, "Visited site with the owner. Wall is uneven — will need packing.")],
    Lead.Status.QUOTATION_SENT: [(K.NOTE, "Itemised quotation shared with two finish options."), (K.WHATSAPP, "Quotation PDF sent on WhatsApp.")],
    Lead.Status.NEGOTIATION: [(K.CALL, "Customer asked to reduce accessories to fit budget. Revised options discussed."), (K.NOTE, "Comparing with another quote; asked for warranty details.")],
    Lead.Status.WON: [(K.NOTE, "Advance received. Production scheduled."), (K.CALL, "Confirmed order. Installation date fixed.")],
}

F = FollowUp.Kind
FOLLOW_UPS = {
    Lead.Status.NEW: [(F.CALL, "First call — understand requirement"), (F.WHATSAPP, "Send intro + Instagram reels")],
    Lead.Status.CONTACTED: [(F.SITE_VISIT, "Fix site visit"), (F.CALL, "Check if photos were shared")],
    Lead.Status.SITE_VISIT: [(F.QUOTATION, "Prepare and send quotation"), (F.MEETING, "Finish selection at studio")],
    Lead.Status.QUOTATION_SENT: [(F.CALL, "Follow up on quotation"), (F.WHATSAPP, "Share finish samples")],
    Lead.Status.NEGOTIATION: [(F.MEETING, "Final discussion on scope"), (F.CALL, "Confirm revised quote")],
}
QUOTATION_DETAILS = [
    "{service}: carcass, shutters and fitting. 2 finish options included. Valid for 30 days.",
    "{service} as per site measurement — includes hardware, soft-close hinges and installation. Excludes civil work.",
    "{service}: 3 units with lofts, laminate finish, delivery and installation. 50% advance, balance on handover.",
]

CALL_OUTCOMES = ["Spoke to customer — interested, will share photos.", "No answer; WhatsApp message sent.", "Customer requested a site visit.",
                 "Explained the process and timelines."]
