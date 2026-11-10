from django.db import models
from django.utils.text import slugify


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class PublishableModel(TimeStampedModel):
    """Content the admin can hide from the website and drag into order."""

    is_published = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        abstract = True


class SlugModel(models.Model):
    """Fills `slug` from `slug_source` (default `title`) the first time the row is saved."""

    slug_source = "title"
    slug = models.SlugField(max_length=140, unique=True, blank=True)

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(getattr(self, self.slug_source, ""))[:120] or "item"
            slug, n = base, 2
            while type(self).objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug, n = f"{base}-{n}", n + 1
            self.slug = slug
        super().save(*args, **kwargs)


class SeoFields(models.Model):
    seo_title = models.CharField(max_length=70, blank=True, help_text="Defaults to the title if blank.")
    seo_description = models.CharField(max_length=160, blank=True)

    class Meta:
        abstract = True


class BusinessLine(models.TextChoices):
    UPVC = "UPVC", "UPVC Works"
    POLYWOOD = "POLYWOOD", "Polywood Works"
    BOTH = "BOTH", "UPVC & Polywood"
