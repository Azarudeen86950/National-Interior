# Graph Report - National Interior  (2026-11-10)

## Corpus Check
- 141 files · ~66,799 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 4, .css 2, .example 1)

## Summary
- 1081 nodes · 3055 edges · 60 communities (32 shown, 28 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 237 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `32a2e38f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- website/serializers.py
- quotations/services.py
- Database Schema Indexes
- quotations/tests.py
- MeSerializer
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
- Page Artwork Library
- crm/serializers.py
- demo/services.py
- QuotationViewSet
- User
- Project
- UserSerializer
- django_db
- Django Admin Registration
- DeleteFilesMixin
- demo/tests.py
- avatar
- accounts/views.py
- ChangePasswordSerializer
- website/models.py
- _NumberedCanvas
- Quotation
- seed_demo.py
- User Manager
- quotations/views.py
- django_apps
- API Pagination
- accounts/admin.py

## God Nodes (most connected - your core abstractions)
1. `Lead` - 54 edges
2. `Btn()` - 38 edges
3. `Media()` - 38 edges
4. `apiErrorMessage()` - 32 edges
5. `react` - 32 edges
6. `User` - 31 edges
7. `useToast()` - 27 edges
8. `Service` - 27 edges
9. `react-router-dom` - 27 edges
10. `ContentSerializer` - 26 edges

## Surprising Connections (you probably didn't know these)
- `CmsFaqSerializer` --uses--> `Faq`  [INFERRED]
  backend/apps/website/serializers.py → backend/apps/website/models.py
- `CmsMaterialSerializer` --uses--> `MaterialProfile`  [INFERRED]
  backend/apps/website/serializers.py → backend/apps/website/models.py
- `CmsPostSerializer` --uses--> `BlogPost`  [INFERRED]
  backend/apps/website/serializers.py → backend/apps/website/models.py
- `CmsProcessStepSerializer` --uses--> `ProcessStep`  [INFERRED]
  backend/apps/website/serializers.py → backend/apps/website/models.py
- `CmsProjectSerializer` --uses--> `Project`  [INFERRED]
  backend/apps/website/serializers.py → backend/apps/website/models.py

## Import Cycles
- None detected.

## Communities (60 total, 28 thin omitted)

### Community 0 - "website/serializers.py"
Cohesion: 0.05
Nodes (50): CmsFaqSerializer, Meta, CmsMaterialSerializer, Meta, CmsPostSerializer, Meta, CmsProcessStepSerializer, Meta (+42 more)

### Community 1 - "quotations/services.py"
Cohesion: 0.15
Nodes (13): test_quotations_made_on_demo_enquiries_are_removed_with_demo(), inr(), QuotationProfile, company_block(), create_quotation(), defaults_for(), duplicate(), financial_year() (+5 more)

### Community 2 - "Database Schema Indexes"
Cohesion: 0.06
Nodes (64): accounts_user_email_b2644a56_like, accounts_user_groups_group_id_bd11a704, accounts_user_groups_user_id_52b62117, accounts_user_user_permissions_permission_id_113bb443, accounts_user_user_permissions_user_id_e4f0a161, auth_group_name_a6ea08ec_like, auth_group_permissions_group_id_b120cbf9, auth_group_permissions_permission_id_84c5c92e (+56 more)

### Community 3 - "quotations/tests.py"
Cohesion: 0.07
Nodes (31): _below_100(), _below_1000(), compute(), q(), rupees_in_words(), stage_amounts(), Totals, _words() (+23 more)

### Community 4 - "MeSerializer"
Cohesion: 0.17
Nodes (9): LoginSerializer, MeSerializer, Meta, _clear_refresh_cookie(), LoginView, LogoutView, MeView, RefreshView (+1 more)

### Community 5 - "LeadDetailPage.jsx"
Cohesion: 0.06
Nodes (119): AdminApp(), CONTENT, AdminLayout(), DemoCard(), BUDGET_CHOICES, followUpPresets(), LOST_REASONS, NEEDS_DETAILS (+111 more)

### Community 6 - "website/views.py"
Cohesion: 0.11
Nodes (12): Service, Meta, EnquirySerializer, CmsMixin, CmsSettingsView, EnquiryView, HomeView, PublicMixin (+4 more)

### Community 7 - "analytics/views.py"
Cohesion: 0.18
Nodes (10): Role, DashboardView, _labelled(), FollowUp, Kind, Meta, FollowUpSerializer, Meta (+2 more)

### Community 8 - "Frontend Dependencies"
Cohesion: 0.09
Nodes (24): dependencies, axios@^1.21.0, lucide-react@^1.68.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.5, recharts@^3.10.1, @tanstack/react-query@^5.105.3 (+16 more)

### Community 9 - "calc.js"
Cohesion: 0.39
Nodes (7): b100(), b1000(), computeTotals(), ONES, P(), TENS, words()

### Community 10 - "crm/views.py"
Cohesion: 0.11
Nodes (5): FollowUpFilter, Meta, FollowUpViewSet, LeadFilter, Meta

### Community 11 - "Generated Placeholder Images"
Cohesion: 0.29
Nodes (18): bathroom(), before(), _finish(), _floor(), _font(), _glow(), _grain(), _hex() (+10 more)

### Community 12 - "Media"
Cohesion: 0.07
Nodes (98): AdminApp, queryClient, get(), LINES, opts, PROJECT_FILTERS, submitEnquiry(), useFaqs() (+90 more)

### Community 13 - "letterpad.py"
Cohesion: 0.14
Nodes (8): blank_pdf(), contact_lines(), draw(), block(), _fmt_phone(), _icon(), _spaced(), test_letterpad_pdf_and_quotation_use_letterpad_contacts()

### Community 14 - "Lead"
Cohesion: 0.12
Nodes (19): ActivityInline, FollowUpAdmin, LeadAdmin, Lead, Meta, PropertyType, Source, Status (+11 more)

### Community 15 - "pdf.py"
Cohesion: 0.18
Nodes (8): esc(), fmt_phone(), _grid(), money(), num(), P(), render(), _style()

### Community 16 - "Page Artwork Library"
Cohesion: 0.29
Nodes (7): ART, grain(), home(), kitchen(), material(), P, wardrobe()

### Community 17 - "crm/serializers.py"
Cohesion: 0.07
Nodes (16): ImageFieldsMixin, IndianPhoneField, RelativeImageField, string_list(), normalize_indian_phone(), ActivityCreateSerializer, AssignSerializer, CompleteFollowUpSerializer (+8 more)

### Community 18 - "demo/services.py"
Cohesion: 0.11
Nodes (17): DemoChange, Meta, DemoObject, Meta, change(), clear_demo(), created(), _ct() (+9 more)

### Community 19 - "QuotationViewSet"
Cohesion: 0.18
Nodes (4): QuotationSerializer, Meta, _drf(), QuotationViewSet

### Community 20 - "User"
Cohesion: 0.16
Nodes (5): User, Meta, UserMiniSerializer, Meta, TeamView

### Community 21 - "Project"
Cohesion: 0.17
Nodes (8): SeoFields, Meta, SlugModel, Meta, BlogPost, Meta, Project, Meta

### Community 22 - "UserSerializer"
Cohesion: 0.22
Nodes (3): UserSerializer, Meta, UserViewSet

### Community 23 - "django_db"
Cohesion: 0.16
Nodes (6): Migration, Migration, Migration, Migration, Migration, Migration

### Community 25 - "Django Admin Registration"
Cohesion: 0.32
Nodes (5): ProjectAdmin, ProjectImageInline, ServiceAdmin, ServiceImageInline, SiteSettingsAdmin

### Community 26 - "DeleteFilesMixin"
Cohesion: 0.25
Nodes (3): DeleteFilesMixin, ReorderMixin, _cms()

### Community 27 - "demo/tests.py"
Cohesion: 0.12
Nodes (14): seeded(), snapshot(), test_demo_api_is_owner_only(), test_load_fills_everything_and_delete_restores_exactly(), test_load_twice_is_refused(), test_real_enquiries_survive_demo_delete(), ProjectImage, Meta (+6 more)

### Community 28 - "avatar"
Cohesion: 0.40
Nodes (3): avatar(), photo(), img()

### Community 31 - "website/models.py"
Cohesion: 0.08
Nodes (18): PublishableModel, Meta, validate_image_size(), Command, Artwork, Faq, Meta, Topic (+10 more)

### Community 33 - "Quotation"
Cohesion: 0.15
Nodes (10): BusinessLine, TimeStampedModel, Meta, test_demo_quotations_and_numbering_restored(), Quotation, Meta, Status, TaxMode (+2 more)

### Community 38 - "quotations/views.py"
Cohesion: 0.09
Nodes (16): RoleAccess, as_options(), items_for_room(), QuotationItem, Meta, Unit, QuotationItemSerializer, Meta (+8 more)

### Community 41 - "django_apps"
Cohesion: 0.09
Nodes (7): AccountsConfig, AnalyticsConfig, CoreConfig, CrmConfig, DemoConfig, QuotationsConfig, WebsiteConfig

## Knowledge Gaps
- **28 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Lead` connect `Lead` to `website/serializers.py`, `Quotation`, `quotations/services.py`, `quotations/tests.py`, `quotations/views.py`, `analytics/views.py`, `website/views.py`, `crm/views.py`, `crm/serializers.py`, `demo/services.py`, `QuotationViewSet`, `demo/tests.py`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Are the 30 inferred relationships involving `Lead` (e.g. with `DashboardView` and `BusinessLine`) actually correct?**
  _`Lead` has 30 INFERRED edges - model-reasoned connections that need verification._
- **Should `website/serializers.py` be split into smaller, more focused modules?**
  _Cohesion score 0.05451127819548872 - nodes in this community are weakly interconnected._
- **Why does `User` connect `User` to `quotations/tests.py`, `MeSerializer`, `accounts/admin.py`, `crm/serializers.py`, `demo/services.py`, `UserSerializer`, `demo/tests.py`, `accounts/views.py`, `website/models.py`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `quotations/services.py` be split into smaller, more focused modules?**
  _Cohesion score 0.14666666666666667 - nodes in this community are weakly interconnected._
- **Why does `Role` connect `analytics/views.py` to `quotations/tests.py`, `quotations/views.py`, `website/views.py`, `crm/views.py`, `crm/serializers.py`, `demo/services.py`, `QuotationViewSet`, `demo/tests.py`, `accounts/views.py`, `website/models.py`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `Database Schema Indexes` be split into smaller, more focused modules?**
  _Cohesion score 0.058173076923076925 - nodes in this community are weakly interconnected._