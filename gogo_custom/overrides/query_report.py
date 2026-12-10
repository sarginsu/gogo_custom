import frappe
from frappe.desk.query_report import run as original_run

# Urutan, label, dan lebar kolom yang tampil. Kolom yang tidak ada di sini disembunyikan.
STOCK_BALANCE_COLUMNS = [
	{"fieldname": "item_code", "width": 200},
	{"fieldname": "item_name", "width": 320},
	{"fieldname": "bal_qty", "width": 140},
	{"fieldname": "bal_val", "width": 160},
	{"fieldname": "warehouse", "width": 220},
	{"fieldname": "stock_uom", "label": "UOM", "width": 100},
]


@frappe.whitelist()
@frappe.read_only()
def run(report_name, *args, **kwargs):
	result = original_run(report_name, *args, **kwargs)

	if report_name == "Stock Balance" and isinstance(result, dict):
		shape_columns(result, STOCK_BALANCE_COLUMNS)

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

	shown = {spec["fieldname"] for spec in layout}
	for row in result.get("result") or []:
		if isinstance(row, dict):
			for fieldname in list(row):
				if fieldname not in shown:
					row.pop(fieldname, None)
