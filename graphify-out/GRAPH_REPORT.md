# Graph Report - National Interior  (2026-11-20)

## Corpus Check
- 142 files · ~67,908 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 4, .css 2, .example 1)

## Summary
- 1107 nodes · 3099 edges · 57 communities (29 shown, 28 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 245 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `32a2e38f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- website/serializers.py
- quotations/services.py
- Database Schema Indexes
- calc.py
- accounts/views.py
- LeadDetailPage.jsx
- website/views.py
- analytics/views.py
- Frontend Dependencies
- calc.js
- crm/views.py
- Generated Placeholder Images
- Media
- letterpad.py
- Lead
- pdf.py
- quotations/tests.py
- fields.py
- demo/services.py
- pytest
- User
- website/models.py
- UserSerializer
- django_db
- Django Admin Registration
- DeleteFilesMixin
- demo/tests.py
- accounts/views.py
- website/models.py
- _NumberedCanvas
- seed_demo.py
- User Manager
- quotations/views.py
- django_apps
- API Pagination
- accounts/admin.py

## God Nodes (most connected - your core abstractions)
1. `Lead` - 54 edges
2. `Btn()` - 38 edges
3. `User` - 35 edges
4. `Media()` - 35 edges
5. `react` - 33 edges
6. `apiErrorMessage()` - 32 edges
7. `Role` - 28 edges
8. `react-router-dom` - 28 edges
9. `LeadActivity` - 27 edges
10. `Service` - 27 edges

## Surprising Connections (you probably didn't know these)
- `UserSerializer` --uses--> `Role`  [INFERRED]
  backend/apps/accounts/serializers.py → backend/apps/accounts/models.py
- `DashboardView` --uses--> `Role`  [INFERRED]
  backend/apps/analytics/views.py → backend/apps/accounts/models.py
- `IsOwner` --uses--> `Role`  [INFERRED]
  backend/apps/core/permissions.py → backend/apps/accounts/models.py
- `RoleAccess` --uses--> `Role`  [INFERRED]
  backend/apps/core/permissions.py → backend/apps/accounts/models.py
- `LeadViewSet` --uses--> `Role`  [INFERRED]
  backend/apps/crm/views.py → backend/apps/accounts/models.py

## Import Cycles
- None detected.

## Communities (57 total, 28 thin omitted)

### Community 0 - "website/serializers.py"
Cohesion: 0.05
Nodes (50): CmsFaqSerializer, Meta, CmsMaterialSerializer, Meta, CmsPostSerializer, Meta, CmsProcessStepSerializer, Meta (+42 more)

### Community 1 - "quotations/services.py"
Cohesion: 0.06
Nodes (27): inr(), as_options(), items_for_room(), Quotation, Meta, Status, TaxMode, QuotationItem (+19 more)

### Community 2 - "Database Schema Indexes"
Cohesion: 0.06
Nodes (64): accounts_user_email_b2644a56_like, accounts_user_groups_group_id_bd11a704, accounts_user_groups_user_id_52b62117, accounts_user_user_permissions_permission_id_113bb443, accounts_user_user_permissions_user_id_e4f0a161, auth_group_name_a6ea08ec_like, auth_group_permissions_group_id_b120cbf9, auth_group_permissions_permission_id_84c5c92e (+56 more)

### Community 3 - "calc.py"
Cohesion: 0.21
Nodes (9): _below_100(), _below_1000(), compute(), q(), rupees_in_words(), stage_amounts(), Totals, _words() (+1 more)

### Community 4 - "accounts/views.py"
Cohesion: 0.10
Nodes (14): ChangePasswordSerializer, LoginSerializer, MeSerializer, Meta, UserMiniSerializer, Meta, ChangePasswordView, _clear_refresh_cookie() (+6 more)

### Community 5 - "LeadDetailPage.jsx"
Cohesion: 0.07
Nodes (118): AdminApp(), CONTENT, AdminLayout(), DemoCard(), BUDGET_CHOICES, followUpPresets(), LOST_REASONS, NEEDS_DETAILS (+110 more)

### Community 6 - "website/views.py"
Cohesion: 0.17
Nodes (9): BlogPost, Meta, EnquiryView, HomeView, PublicMixin, PublicPostViewSet, PublicProjectViewSet, PublicServiceViewSet (+1 more)

### Community 7 - "analytics/views.py"
Cohesion: 0.15
Nodes (11): DashboardView, _labelled(), FollowUp, Kind, Meta, AssignSerializer, FollowUpCreateSerializer, FollowUpSerializer (+3 more)

### Community 8 - "Frontend Dependencies"
Cohesion: 0.09
Nodes (24): dependencies, axios@^1.21.0, lucide-react@^1.68.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.5, recharts@^3.10.1, @tanstack/react-query@^5.105.3 (+16 more)

### Community 9 - "calc.js"
Cohesion: 0.36
Nodes (8): b100(), b1000(), computeTotals(), ONES, P(), rupeesInWords(), TENS, words()

### Community 10 - "crm/views.py"
Cohesion: 0.16
Nodes (3): FollowUpFilter, Meta, FollowUpViewSet

### Community 11 - "Generated Placeholder Images"
Cohesion: 0.20
Nodes (21): avatar(), bathroom(), before(), _finish(), _floor(), _font(), _glow(), _grain() (+13 more)

### Community 12 - "Media"
Cohesion: 0.05
Nodes (113): AdminApp, queryClient, get(), LINES, opts, PROJECT_FILTERS, submitEnquiry(), useFaqs() (+105 more)

### Community 13 - "letterpad.py"
Cohesion: 0.14
Nodes (8): blank_pdf(), contact_lines(), draw(), block(), _fmt_phone(), _icon(), _spaced(), test_letterpad_pdf_and_quotation_use_letterpad_contacts()

### Community 14 - "Lead"
Cohesion: 0.05
Nodes (44): ActivityInline, FollowUpAdmin, LeadAdmin, Lead, Meta, PropertyType, Source, Status (+36 more)

### Community 15 - "pdf.py"
Cohesion: 0.18
Nodes (8): esc(), fmt_phone(), _grid(), money(), num(), P(), render(), _style()

### Community 16 - "quotations/tests.py"
Cohesion: 0.17
Nodes (11): api(), _create(), lead(), test_correcting_a_draft_leaves_the_enquiry_amount_alone(), test_correcting_a_sent_quotation_updates_the_enquiry_amount(), test_create_numbers_totals_and_pdf(), test_edit_items_recalculates(), test_mark_sent_then_accepted_moves_enquiry() (+3 more)

### Community 17 - "fields.py"
Cohesion: 0.16
Nodes (5): ImageFieldsMixin, IndianPhoneField, RelativeImageField, string_list(), normalize_indian_phone()

### Community 18 - "demo/services.py"
Cohesion: 0.11
Nodes (18): DemoChange, Meta, DemoObject, Meta, change(), clear_demo(), created(), _ct() (+10 more)

### Community 20 - "User"
Cohesion: 0.19
Nodes (8): Role, User, Meta, _login(), owner(), test_changing_password_signs_out_other_sessions(), test_demoted_owner_loses_django_admin_rights(), test_owner_password_reset_signs_out_that_user()

### Community 21 - "website/models.py"
Cohesion: 0.09
Nodes (17): BusinessLine, SeoFields, Meta, SlugModel, Meta, TimeStampedModel, Meta, validate_image_size() (+9 more)

### Community 22 - "UserSerializer"
Cohesion: 0.18
Nodes (4): UserSerializer, Meta, revoke_sessions(), UserViewSet

### Community 23 - "django_db"
Cohesion: 0.17
Nodes (6): Migration, Migration, Migration, Migration, Migration, Migration

### Community 25 - "Django Admin Registration"
Cohesion: 0.32
Nodes (5): ProjectAdmin, ProjectImageInline, ServiceAdmin, ServiceImageInline, SiteSettingsAdmin

### Community 26 - "DeleteFilesMixin"
Cohesion: 0.25
Nodes (3): DeleteFilesMixin, ReorderMixin, _cms()

### Community 27 - "demo/tests.py"
Cohesion: 0.11
Nodes (17): seeded(), snapshot(), test_demo_api_is_owner_only(), test_demo_quotations_and_numbering_restored(), test_load_fills_everything_and_delete_restores_exactly(), test_load_twice_is_refused(), test_quotations_made_on_demo_enquiries_are_removed_with_demo(), test_real_enquiries_survive_demo_delete() (+9 more)

### Community 31 - "website/models.py"
Cohesion: 0.09
Nodes (14): PublishableModel, Meta, Command, Faq, Meta, Topic, HeroSlide, Meta (+6 more)

### Community 38 - "quotations/views.py"
Cohesion: 0.12
Nodes (11): RoleAccess, QuotationListSerializer, Meta, QuotationProfileSerializer, Meta, ScheduleField, LetterpadView, QuotationOptionsView (+3 more)

### Community 41 - "django_apps"
Cohesion: 0.09
Nodes (7): AccountsConfig, AnalyticsConfig, CoreConfig, CrmConfig, DemoConfig, QuotationsConfig, WebsiteConfig

## Knowledge Gaps
- **28 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Lead` connect `Lead` to `website/serializers.py`, `quotations/services.py`, `quotations/views.py`, `analytics/views.py`, `crm/views.py`, `quotations/tests.py`, `demo/services.py`, `website/models.py`, `demo/tests.py`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Are the 30 inferred relationships involving `Lead` (e.g. with `DashboardView` and `BusinessLine`) actually correct?**
  _`Lead` has 30 INFERRED edges - model-reasoned connections that need verification._
- **Should `website/serializers.py` be split into smaller, more focused modules?**
  _Cohesion score 0.05451127819548872 - nodes in this community are weakly interconnected._
- **Why does `User` connect `User` to `accounts/views.py`, `accounts/admin.py`, `analytics/views.py`, `Lead`, `quotations/tests.py`, `demo/services.py`, `UserSerializer`, `demo/tests.py`, `website/models.py`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Are the 19 inferred relationships involving `User` (e.g. with `MeSerializer` and `UserMiniSerializer`) actually correct?**
  _`User` has 19 INFERRED edges - model-reasoned connections that need verification._
- **Should `quotations/services.py` be split into smaller, more focused modules?**
  _Cohesion score 0.05989110707803993 - nodes in this community are weakly interconnected._
- **Why does `Role` connect `User` to `quotations/services.py`, `accounts/views.py`, `quotations/views.py`, `analytics/views.py`, `website/views.py`, `crm/views.py`, `Lead`, `quotations/tests.py`, `demo/services.py`, `UserSerializer`, `demo/tests.py`, `accounts/views.py`, `website/models.py`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._