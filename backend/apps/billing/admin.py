from django.contrib import admin

from .models import Expense, Invoice, InvoiceItem, Receipt


class InvoiceItemInline(admin.TabularInline):
    model = InvoiceItem
    extra = 0


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ["number", "customer_name", "date", "status", "total", "amount_paid"]
    list_filter = ["status"]
    search_fields = ["number", "customer_name"]
    inlines = [InvoiceItemInline]


admin.site.register(Receipt)
admin.site.register(Expense)
