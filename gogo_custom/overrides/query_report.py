import frappe
from frappe.desk.query_report import run as original_run

# Urutan, label, dan lebar kolom yang tampil per report. Kolom yang tidak ada di sini disembunyikan.
# Data baris tidak dibuang: kolom lain bisa membutuhkannya walaupun tidak ditampilkan
# (mis. voucher_type untuk link Voucher #).
REPORT_COLUMNS = {
	"Stock Balance": [
		{"fieldname": "item_code", "width": 420},
		{"fieldname": "bal_qty", "width": 140},
		{"fieldname": "bal_val", "width": 160},
		{"fieldname": "warehouse", "width": 220},
		{"fieldname": "stock_uom", "label": "UOM", "width": 100},
	],
	"Stock Ledger": [
		{"fieldname": "date", "width": 150},
		{"fieldname": "item_code", "width": 420},
		{"fieldname": "in_qty", "width": 110},
		{"fieldname": "out_qty", "width": 110},
		{"fieldname": "qty_after_transaction", "width": 130},
		{"fieldname": "stock_value", "width": 160},
		{"fieldname": "voucher_no", "width": 170},
		{"fieldname": "warehouse", "width": 220},
		{"fieldname": "stock_uom", "label": "UOM", "width": 100},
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
}


@frappe.whitelist()
@frappe.read_only()
def run(report_name, *args, **kwargs):
	result = original_run(report_name, *args, **kwargs)

	if report_name in REPORT_COLUMNS and isinstance(result, dict):
		shape_columns(result, REPORT_COLUMNS[report_name])

	return result


def shape_columns(result, layout):
	by_fieldname = {col.get("fieldname"): col for col in result.get("columns") or [] if isinstance(col, dict)}

	columns = []
	for spec in layout:
		col = by_fieldname.get(spec["fieldname"])
		if not col:
			continue
		col.update({key: value for key, value in spec.items() if key != "fieldname"})
		columns.append(col)

	result["columns"] = columns
