from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import status as http
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsOwner

from . import services


@extend_schema_view(
    get=extend_schema(responses=OpenApiTypes.OBJECT),
    post=extend_schema(request=None, responses={201: OpenApiTypes.OBJECT, 409: None}),
    delete=extend_schema(responses=OpenApiTypes.OBJECT),
)
class DemoView(APIView):
    """GET status · POST load demo data · DELETE remove demo data. Owner only."""

    permission_classes = [IsOwner]

    def get(self, request):
        return Response(services.status())

    def post(self, request):
        try:
            return Response(services.load_demo(), status=http.HTTP_201_CREATED)
        except services.DemoAlreadyLoaded as exc:
            return Response({"detail": str(exc)}, status=http.HTTP_409_CONFLICT)

    def delete(self, request):
        result = services.clear_demo()
        return Response({**result, **services.status()})
