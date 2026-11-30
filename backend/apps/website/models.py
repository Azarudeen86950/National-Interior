"""Everything the public website shows. All of it is editable from the admin panel (Website section)."""

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from apps.core.models import BusinessLine, PublishableModel, SeoFields, SlugModel, TimeStampedModel
from apps.core.validators import validate_image_size


class WorkCategory(models.TextChoices):
    """Shared by services and projects so project filters and 'related projects' line up."""

    KITCHEN = "KITCHEN", "Kitchens"
    WARDROBE = "WARDROBE", "Wardrobes"
    WINDOWS = "WINDOWS", "Windows & Doors"
    FULL_HOME = "FULL_HOME", "Full Homes"
    LIVING = "LIVING", "TV & Living"
    BATHROOM = "BATHROOM", "Bathroom & Utility"
    OTHER = "OTHER", "Other Works"


class Artwork(models.TextChoices):
    """Built-in illustrated artwork the site shows until a real photo is uploaded."""

    KITCHEN = "kitchen", "Kitchen"
    WARDROBE = "wardrobe", "Wardrobe"
    WINDOW = "windowArt", "Window"
    HOME = "home", "Living room"
    MATERIAL = "material", "Material swatches"
    BEFORE = "before", "Old kitchen (before)"


def default_promises():
    return [
        "Measured on site: Every unit is made to your actual measurements.",
        "Finishes you can touch: Choose from physical samples at consultation.",
        "One accountable team: Design, manufacturing and installation by {business_name}.",
    ]


def _image(upload_to, **kw):
    return models.ImageField(upload_to=upload_to, blank=True, validators=[validate_image_size], **kw)


class SiteSettings(TimeStampedModel):
    """Single row (pk=1): company details, contact info and homepage copy."""

    # Identity
    business_name = models.CharField(max_length=120, default="National Interior")
    tagline = models.CharField(max_length=200, default="UPVC and Plywood interiors designed for modern Tamil Nadu homes.")
    owner_name = models.CharField(max_length=120, default="Azar S")
    owner_title = models.CharField(max_length=120, default="Founder · Leads every site personally")
    owner_photo = _image("site/")
    legal_name = models.CharField(max_length=160, blank=True)
    gstin = models.CharField("GSTIN", max_length=15, blank=True)
    year_established = models.PositiveIntegerField(null=True, blank=True)

    # Contact & location
    phone = models.CharField(max_length=20, blank=True)
    phone_2 = models.CharField(max_length=20, blank=True)
    whatsapp = models.CharField(max_length=20, blank=True, help_text="Digits with country code, e.g. 919876543210")
    email = models.EmailField(blank=True)
    area = models.CharField(max_length=160, default="Podanur, Coimbatore, Tamil Nadu")
    address = models.TextField(blank=True, help_text="Full street address with PIN")
    service_area = models.CharField(max_length=120, default="All of Tamil Nadu")
    business_hours = models.CharField(max_length=160, blank=True)
    map_link = models.URLField(max_length=500, blank=True, help_text="Google Maps share link")
    map_embed_url = models.URLField(max_length=1000, blank=True, help_text="Google Maps embed (iframe src) URL")
    instagram_url = models.URLField(blank=True, default="https://www.instagram.com/national_interior_/")
    instagram_handle = models.CharField(max_length=60, blank=True, default="@national_interior_")
    facebook_url = models.URLField(blank=True)
    youtube_url = models.URLField(blank=True)

    # Homepage
    hero_location = models.CharField(max_length=160, default="Podanur, Coimbatore · Serving all of Tamil Nadu")
    hero_title = models.CharField(max_length=120, default="Interiors That Stay Beautiful.")
    hero_title_accent = models.CharField(max_length=120, default="Built for Everyday Living.")
    hero_subtitle = models.CharField(
        max_length=300,
        default=(
            "Thoughtfully designed UPVC and Plywood kitchens, wardrobes and home interiors — "
            "made to measure, with the right material for every room."
        ),
    )
    about_title = models.CharField(max_length=160, default="A Personal Approach to Every Home.")
    about_body = models.TextField(blank=True)
    about_story = models.TextField(blank=True, help_text="Longer story for the About page. Blank line = new paragraph.")
    about_image = _image("site/")
    about_image_2 = _image("site/")
    before_image = _image("site/", help_text="Homepage before/after slider — BEFORE photo")
    after_image = _image("site/", help_text="Homepage before/after slider — AFTER photo")
    cta_image = _image("site/")

    # Call-to-action banner (Services, Home, About, Projects)
    cta_title = models.CharField(max_length=160, default="Planning Your Dream Kitchen or Home Interiors?")
    cta_text = models.CharField(
        max_length=400,
        default=(
            "Let’s understand your space, requirements and budget. Speak with {business_name} to explore "
            "the right UPVC and Plywood solutions for your home."
        ),
    )

    # Services page
    services_title = models.CharField(max_length=160, default="UPVC & Plywood, *Under One Roof.*")
    services_lead = models.CharField(
        max_length=400,
        default="Specialist solutions for every room — the right material for each space, and one team from consultation to handover.",
    )
    upvc_intro = models.CharField(
        max_length=400,
        default="Best for kitchens, wet areas, utility, windows and doors — water- and termite-resistant, low maintenance.",
    )
    plywood_intro = models.CharField(
        max_length=400,
        default=(
            "Termite-treated, edge-sealed plywood for wardrobes, TV units, pooja units and dry-area kitchen "
            "cabinets — with the widest choice of finishes."
        ),
    )
    promises_title = models.CharField(max_length=160, default="What You Can *Count On.*")
    promises = models.JSONField(
        default=default_promises,
        blank=True,
        help_text='Up to 3 "Title: description" lines',
    )
    materials_title = models.CharField(max_length=160, default="A Smarter Approach to *Everyday* Interiors.")
    materials_intro = models.CharField(
        max_length=400,
        default="What UPVC and Plywood are, where each one shines, where it doesn’t, and how they compare with aluminium.",
    )
    process_title = models.CharField(max_length=160, default="Six Clear Steps, *No Surprises.*")
    process_intro = models.CharField(
        max_length=400,
        default="Here is exactly what happens from your first message to the day we hand over your home.",
    )

    stat_projects = models.PositiveIntegerField(default=0, help_text="Projects completed (0 = hidden)")
    stat_years = models.PositiveIntegerField(default=0, help_text="Years of experience (0 = hidden)")
    stat_clients = models.PositiveIntegerField(default=0, help_text="Happy families (0 = hidden)")

    seo_description = models.CharField(max_length=180, blank=True)

    class Meta:
        verbose_name_plural = "site settings"

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return "Site settings"


class HeroSlide(PublishableModel):
    """One 'shot' of the homepage hero film."""

    caption = models.CharField(max_length=80)
    image = _image("hero/")
    art = models.CharField(max_length=20, choices=Artwork.choices, default=Artwork.KITCHEN)
    art_options = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.caption


class Service(SlugModel, SeoFields, PublishableModel):
    title = models.CharField(max_length=120)
    business_line = models.CharField(max_length=10, choices=BusinessLine.choices, default=BusinessLine.UPVC)
    category = models.CharField(max_length=12, choices=WorkCategory.choices, default=WorkCategory.KITCHEN)
    short_description = models.CharField(max_length=240)
    description = models.TextField(blank=True)
    highlights = models.JSONField(default=list, blank=True, help_text="Short bullet points")
    options = models.JSONField(default=list, blank=True, help_text='Types / layouts as "Title: description" lines')
    features = models.JSONField(default=list, blank=True, help_text="Storage & hardware features")
    specs = models.JSONField(default=list, blank=True, help_text='"Label: value" lines for the specification table')
    cover_image = _image("services/")
    art = models.CharField(max_length=20, choices=Artwork.choices, default=Artwork.KITCHEN)
    is_featured = models.BooleanField(default=True, help_text="Show on the home page")

    class Meta:
        ordering = ["order", "title"]

    def __str__(self):
        return f"{self.title} ({self.get_business_line_display()})"


class ServiceImage(TimeStampedModel):
    service = models.ForeignKey(Service, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="services/", validators=[validate_image_size])
    caption = models.CharField(max_length=160, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]


class Project(SlugModel, SeoFields, PublishableModel):
    """A completed (or sample) job shown in the portfolio."""

    title = models.CharField(max_length=140)
    category = models.CharField(max_length=12, choices=WorkCategory.choices, default=WorkCategory.KITCHEN)
    business_line = models.CharField(max_length=10, choices=BusinessLine.choices, default=BusinessLine.UPVC)
    service = models.ForeignKey(Service, null=True, blank=True, on_delete=models.SET_NULL, related_name="projects")
    location = models.CharField(max_length=120, blank=True)
    property_type = models.CharField(max_length=60, blank=True)
    summary = models.CharField(max_length=300)
    brief = models.TextField(blank=True, help_text="What the family needed")
    solution = models.TextField(blank=True, help_text="What we built and why")
    highlights = models.JSONField(default=list, blank=True)
    cover_image = _image("projects/")
    before_image = _image("projects/")
    after_image = _image("projects/")
    art = models.CharField(max_length=20, choices=Artwork.choices, default=Artwork.KITCHEN)
    art_options = models.JSONField(default=dict, blank=True)
    completed_on = models.DateField(null=True, blank=True)
    is_featured = models.BooleanField(default=False, help_text="Show on the home page")

    class Meta:
        ordering = ["order", "-completed_on", "-created_at"]

    def __str__(self):
        return self.title


class ProjectImage(TimeStampedModel):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="projects/", validators=[validate_image_size])
    caption = models.CharField(max_length=160, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]


class Testimonial(PublishableModel):
    client_name = models.CharField(max_length=120)
    location = models.CharField(max_length=120, blank=True)
    service_label = models.CharField(max_length=120, blank=True)
    quote = models.TextField()
    rating = models.PositiveSmallIntegerField(default=5, validators=[MinValueValidator(1), MaxValueValidator(5)])
    photo = _image("testimonials/")
    is_featured = models.BooleanField(default=True)

    class Meta:
        ordering = ["order", "-created_at"]

    def __str__(self):
        return self.client_name


class Faq(PublishableModel):
    class Topic(models.TextChoices):
        GENERAL = "GENERAL", "General"
        UPVC = "UPVC", "UPVC"
        PLYWOOD = "PLYWOOD", "Plywood"
        PROCESS = "PROCESS", "Process & pricing"

    question = models.CharField(max_length=220)
    answer = models.TextField()
    topic = models.CharField(max_length=10, choices=Topic.choices, default=Topic.GENERAL)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "FAQ"

    def __str__(self):
        return self.question


class ProcessStep(PublishableModel):
    title = models.CharField(max_length=120)
    description = models.TextField()
    tip = models.CharField(max_length=200, blank=True)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.title


class MaterialProfile(PublishableModel):
    """One tab of the material comparison (UPVC, Plywood, Aluminium)."""

    name = models.CharField(max_length=60)
    tagline = models.CharField(max_length=200, blank=True)
    is_ours = models.BooleanField(default=False, help_text="A material National Interior works in")
    # [{"label": "Moisture", "score": 5, "text": "..."}]; score 0 = text-only row
    rows = models.JSONField(default=list, blank=True)
    advantages = models.JSONField(default=list, blank=True)
    limitations = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.name


class InstagramReel(PublishableModel):
    """A reel shown in the "See our work in action" strip.

    Reels pulled from the connected Instagram account have `ig_id` and a playable `video_url`
    (kept fresh by apps.website.instagram.sync). Reels added by hand only need a reel link;
    the site plays those with Instagram's own embedded player.
    """

    title = models.CharField(max_length=80)
    url = models.URLField(max_length=500, blank=True, help_text="Link to the reel on Instagram")
    thumbnail = _image("reels/")
    art = models.CharField(max_length=20, choices=Artwork.choices, default=Artwork.KITCHEN)
    art_options = models.JSONField(default=dict, blank=True)
    ig_id = models.CharField("Instagram media id", max_length=40, unique=True, null=True, blank=True, editable=False)
    video_url = models.URLField(max_length=2000, blank=True, editable=False)
    caption = models.TextField(blank=True, editable=False)
    posted_at = models.DateTimeField(null=True, blank=True, editable=False)

    class Meta:
        # Synced reels newest first (as on Instagram), then hand-added ones in their dragged order.
        ordering = [models.F("posted_at").desc(nulls_last=True), "order", "id"]

    def __str__(self):
        return self.title


class InstagramConnection(TimeStampedModel):
    """The access token that lets the site read the business's own Instagram reels. Admin only; never sent to the website."""

    access_token = models.TextField(blank=True)
    user_id = models.CharField(max_length=40, blank=True)
    username = models.CharField(max_length=60, blank=True)
    token_expires_at = models.DateTimeField(null=True, blank=True)
    token_refreshed_at = models.DateTimeField(null=True, blank=True)
    last_attempt_at = models.DateTimeField(null=True, blank=True)
    last_synced_at = models.DateTimeField(null=True, blank=True)
    last_error = models.CharField(max_length=300, blank=True)
    reel_limit = models.PositiveSmallIntegerField(default=12)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return f"Instagram @{self.username}" if self.username else "Instagram (not connected)"


class LegalPage(TimeStampedModel):
    """Privacy policy and terms & conditions, edited under Website → Legal pages (format: see legal_defaults.py)."""

    class Slug(models.TextChoices):
        PRIVACY = "privacy-policy", "Privacy policy"
        TERMS = "terms-and-conditions", "Terms & conditions"

    slug = models.SlugField(max_length=40, unique=True, choices=Slug.choices)
    title = models.CharField(max_length=120)
    intro = models.CharField(max_length=400, blank=True)
    body = models.TextField()
    updated_on = models.DateField(help_text='Shown as "Last updated" on the page')

    class Meta:
        ordering = ["slug"]

    def __str__(self):
        return self.get_slug_display()
