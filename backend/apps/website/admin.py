from django.contrib import admin

from . import models


@admin.register(models.SiteSettings)
class SiteSettingsAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return not models.SiteSettings.objects.exists()


class ServiceImageInline(admin.TabularInline):
    model = models.ServiceImage
    extra = 0


@admin.register(models.Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ["title", "business_line", "category", "is_published", "is_featured", "order"]
    list_filter = ["business_line", "category", "is_published"]
    list_editable = ["order"]
    inlines = [ServiceImageInline]


class ProjectImageInline(admin.TabularInline):
    model = models.ProjectImage
    extra = 0


@admin.register(models.Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ["title", "category", "business_line", "location", "is_published", "is_featured", "order"]
    list_filter = ["category", "business_line", "is_published"]
    inlines = [ProjectImageInline]


for m in (models.HeroSlide, models.Testimonial, models.Faq, models.ProcessStep, models.MaterialProfile, models.InstagramReel, models.InstagramConnection, models.LegalPage):
    admin.site.register(m)
