# The Journal (blog) was removed from the site.

from django.db import migrations


def forget_demo_posts(apps, schema_editor):
    """Drop demo-data bookkeeping for journal posts so 'Remove demo data' still works without the table."""
    ContentType = apps.get_model("contenttypes", "ContentType")
    ct = ContentType.objects.filter(app_label="website", model="blogpost").first()
    if not ct:
        return
    for name in ("DemoObject", "DemoChange"):
        try:
            model = apps.get_model("demo", name)
        except LookupError:  # the demo app has since been removed
            return
        model.objects.filter(content_type=ct).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("website", "0001_initial"),
        ("contenttypes", "0002_remove_content_type_name"),
    ]

    operations = [
        migrations.RunPython(forget_demo_posts, migrations.RunPython.noop),
        migrations.DeleteModel(name="BlogPost"),
    ]
