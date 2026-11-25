from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.include_root_view = False
router.register("crm/leads", views.LeadViewSet, basename="lead")
router.register("crm/follow-ups", views.FollowUpViewSet, basename="follow-up")
router.register("crm/tasks", views.TaskViewSet, basename="task")

urlpatterns = router.urls
