import frappe
from frappe.desk.query_report import run as original_run

# Urutan, label, dan lebar kolom yang tampil per report. Kolom yang tidak ada di sini disembunyikan.
# {"fieldname": "*"} menempatkan kolom dinamis (mis. akun income dan pajak) di posisi itu.
# Data baris tidak dibuang: kolom lain bisa membutuhkannya walaupun tidak ditampilkan
# (mis. voucher_type untuk link Voucher #).
REPORT_COLUMNS = {
	"Stock Balance": [
		{"fieldname": "item_code", "width": 420},
		{"fieldname": "bal_qty", "width": 140},
		{"fieldname": "bal_val", "width": 160},
		{"fieldname": "stock_uom", "label": "UOM", "width": 100},
		{"fieldname": "warehouse", "width": 220},
	],
	"Stock Ledger": [
		{"fieldname": "date", "width": 150},
		{"fieldname": "item_code", "width": 420},
		{"fieldname": "in_qty", "width": 110},
		{"fieldname": "out_qty", "width": 110},
		{"fieldname": "qty_after_transaction", "width": 130},
		{"fieldname": "stock_value", "width": 160},
		{"fieldname": "voucher_no", "width": 170},
		{"fieldname": "stock_uom", "label": "UOM", "width": 100},
		{"fieldname": "warehouse", "width": 220},
	],
	"General Ledger": [
		{"fieldname": "posting_date", "width": 120},
		{"fieldname": "account", "width": 300},
		{"fieldname": "debit", "width": 150},
		{"fieldname": "credit", "width": 150},
		{"fieldname": "balance", "width": 160},
		{"fieldname": "voucher_type", "width": 160},
		{"fieldname": "voucher_no", "width": 190},
		# {"fieldname": "against_voucher", "width": 190},
		# {"fieldname": "party", "width": 180},
	],
	"Sales Register": [
		# {"fieldname": "voucher_type", "width": 120},
		{"fieldname": "posting_date", "width": 110},
		{"fieldname": "voucher_no", "width": 130},
		# {"fieldname": "customer_name", "width": 160},
		# {"fieldname": "customer_group", "width": 140},
		# {"fieldname": "territory", "width": 100},
		# {"fieldname": "tax_id", "width": 120},
		# {"fieldname": "receivable_account", "width": 160},
		# {"fieldname": "project", "width": 100},
		# {"fieldname": "sales_order", "width": 130},
		# {"fieldname": "delivery_note", "width": 130},
		# {"fieldname": "cost_center", "width": 120},
		# {"fieldname": "warehouse", "width": 160},
		# {"fieldname": "currency", "width": 80},
		{"fieldname": "*"},
		{"fieldname": "net_total", "width": 140},
		{"fieldname": "tax_total", "width": 130},
		{"fieldname": "grand_total", "width": 140},
		# {"fieldname": "rounded_total", "width": 140},
		{"fieldname": "outstanding_amount", "width": 150},
		{"fieldname": "debit", "width": 130},
		{"fieldname": "credit", "width": 130},
		{"fieldname": "balance", "width": 130},
		# {"fieldname": "remarks", "width": 150},
		{"fieldname": "customer", "width": 160},
		{"fieldname": "mode_of_payment", "width": 140},
		{"fieldname": "owner", "width": 140},
	],
	"Purchase Register": [
		# {"fieldname": "voucher_type", "width": 120},
		{"fieldname": "posting_date", "width": 110},
		{"fieldname": "voucher_no", "width": 130},
		# {"fieldname": "supplier_name", "width": 160},
		# {"fieldname": "supplier_group", "width": 140},
		# {"fieldname": "payable_account", "width": 160},
		# {"fieldname": "project", "width": 100},
		# {"fieldname": "purchase_order", "width": 130},
		# {"fieldname": "purchase_receipt", "width": 130},
		# {"fieldname": "currency", "width": 80},
		{"fieldname": "*"},
		{"fieldname": "net_total", "width": 140},
		{"fieldname": "total_tax", "width": 130},
		{"fieldname": "grand_total", "width": 140},
		{"fieldname": "rounded_total", "width": 140},
		{"fieldname": "outstanding_amount", "width": 150},
		{"fieldname": "debit", "width": 130},
		{"fieldname": "credit", "width": 130},
		{"fieldname": "balance", "width": 130},
		# {"fieldname": "remarks", "width": 150},
		{"fieldname": "supplier_id", "width": 160},
		{"fieldname": "tax_id", "width": 120},
		{"fieldname": "mode_of_payment", "width": 140},
		# {"fieldname": "bill_no", "width": 120},
		# {"fieldname": "bill_date", "width": 100},
	],
	"Accounts Receivable": [
		{"fieldname": "posting_date", "width": 110},
		# {"fieldname": "party_type", "width": 100},
		{"fieldname": "party", "width": 180},
		# {"fieldname": "party_account", "width": 180},
		# {"fieldname": "customer_name", "width": 180},
		# {"fieldname": "customer_primary_contact", "width": 160},
		# {"fieldname": "cost_center", "width": 120},
		# {"fieldname": "project", "width": 100},
		# {"fieldname": "voucher_type", "width": 140},
		{"fieldname": "voucher_no", "width": 180},
		{"fieldname": "due_date", "width": 110},
		{"fieldname": "payment_term", "width": 140},
		{"fieldname": "invoice_grand_total", "width": 150},
		{"fieldname": "invoiced", "width": 140},
		{"fieldname": "paid", "width": 140},
		{"fieldname": "credit_note", "width": 140},
		{"fieldname": "outstanding", "width": 150},
		{"fieldname": "age", "width": 80},
		{"fieldname": "range0", "width": 120},
		{"fieldname": "range1", "width": 120},
		{"fieldname": "range2", "width": 120},
		{"fieldname": "range3", "width": 120},
		{"fieldname": "range4", "width": 120},
		{"fieldname": "range5", "width": 120},
		# {"fieldname": "currency", "width": 80},
		{"fieldname": "future_ref", "width": 140},
		{"fieldname": "future_amount", "width": 150},
		{"fieldname": "remaining_balance", "width": 150},
		# {"fieldname": "po_no", "width": 140},
		# {"fieldname": "delivery_notes", "width": 160},
		# {"fieldname": "territory", "width": 100},
		# {"fieldname": "customer_group", "width": 140},
		# {"fieldname": "sales_person", "width": 140},
		# {"fieldname": "sales_partner", "width": 140},
		# {"fieldname": "remarks", "width": 200},
	],
	"Accounts Receivable Summary": [
		# {"fieldname": "party_type", "width": 100},
		{"fieldname": "party", "width": 180},
		{"fieldname": "party_name", "width": 180},
		# {"fieldname": "advance", "width": 130},
		{"fieldname": "invoiced", "width": 140},
		{"fieldname": "paid", "width": 140},
		{"fieldname": "credit_note", "width": 140},
		{"fieldname": "outstanding", "width": 150},
		{"fieldname": "gl_balance", "width": 140},
		{"fieldname": "diff", "width": 120},
		{"fieldname": "range0", "width": 120},
		{"fieldname": "range1", "width": 120},
		{"fieldname": "range2", "width": 120},
		{"fieldname": "range3", "width": 120},
		{"fieldname": "range4", "width": 120},
		{"fieldname": "range5", "width": 120},
		{"fieldname": "total_due", "width": 150},
		{"fieldname": "future_amount", "width": 150},
		{"fieldname": "remaining_balance", "width": 150},
		# {"fieldname": "territory", "width": 100},
		# {"fieldname": "customer_group", "width": 140},
		# {"fieldname": "sales_person", "width": 140},
		# {"fieldname": "sales_partner", "width": 140},
		# {"fieldname": "currency", "width": 80},
	],
}

# Semua kolom statis per report, termasuk yang disembunyikan di REPORT_COLUMNS.
# Kolom yang tidak ada di sini dianggap dinamis dan dimunculkan di posisi "*".
STATIC_FIELDS = {
	"Sales Register": {
		"voucher_type",
		"voucher_no",
		"posting_date",
		"customer",
		"customer_name",
		"customer_group",
		"territory",
		"tax_id",
		"receivable_account",
		"mode_of_payment",
		"project",
		"owner",
		"sales_order",
		"delivery_note",
		"cost_center",
		"warehouse",
		"currency",
		"debit",
		"credit",
		"balance",
		"net_total",
		"tax_total",
		"grand_total",
		"rounded_total",
		"outstanding_amount",
		"remarks",
	},
	"Purchase Register": {
		"voucher_type",
		"voucher_no",
		"posting_date",
		"supplier_id",
		"supplier_name",
		"supplier_group",
		"tax_id",
		"payable_account",
		"mode_of_payment",
		"project",
		"bill_no",
		"bill_date",
		"purchase_order",
		"purchase_receipt",
		"currency",
		"debit",
		"credit",
		"balance",
		"net_total",
		"total_tax",
		"grand_total",
		"rounded_total",
		"outstanding_amount",
		"remarks",
	},
}


@frappe.whitelist()
@frappe.read_only()
def run(report_name, *args, **kwargs):
	result = original_run(report_name, *args, **kwargs)

	if report_name in REPORT_COLUMNS and isinstance(result, dict):
		shape_columns(result, REPORT_COLUMNS[report_name], STATIC_FIELDS.get(report_name, set()))

	return result


def shape_columns(result, layout, static_fields):
	original = [col for col in result.get("columns") or [] if isinstance(col, dict)]
	by_fieldname = {col.get("fieldname"): col for col in original}

	columns = []
	for spec in layout:
		if spec["fieldname"] == "*":
			columns += [col for col in original if col.get("fieldname") not in static_fields]
			continue

		col = by_fieldname.get(spec["fieldname"])
		if not col:
			continue
		col.update({key: value for key, value in spec.items() if key != "fieldname"})
		columns.append(col)

	result["columns"] = columns
