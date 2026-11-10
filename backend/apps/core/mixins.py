from django.db import transaction
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response


class ReorderMixin:
    """POST {"ids": [...]} to `<list>/reorder/` saves a dragged order (first id gets order 0)."""

    @action(detail=False, methods=["post"])
    def reorder(self, request):
        ids = request.data.get("ids")
        model = self.get_queryset().model
        if not isinstance(ids, list) or not all(isinstance(i, int) for i in ids):
            raise ValidationError({"ids": "Send a list of ids in the new order."})
        with transaction.atomic():
            for order, pk in enumerate(ids):
                model.objects.filter(pk=pk).update(order=order)
        return Response({"ok": True})


class DeleteFilesMixin:
    """Removes uploaded files from disk when the row is deleted."""

    file_fields: tuple[str, ...] = ("image",)

    def perform_destroy(self, instance):
        for name in self.file_fields:
            f = getattr(instance, name, None)
            if f:
                f.delete(save=False)
        instance.delete()
