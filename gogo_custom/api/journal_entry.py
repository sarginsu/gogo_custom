import frappe
from frappe import _
from frappe.utils import flt


@frappe.whitelist()
def create_expense_entry(posting_date, company, source_account, expenses, remark=None):
	"""Membuat dan men-submit satu Journal Entry dari form Input Biaya di list Journal Entry."""
	if isinstance(expenses, str):
		expenses = frappe.parse_json(expenses)

	validate_source_account(source_account, company)

	if not expenses:
		frappe.throw(_("Isi minimal satu baris biaya."))

	cost_center = frappe.get_cached_value("Company", company, "cost_center")

	je = frappe.new_doc("Journal Entry")
	je.voucher_type = "Journal Entry"
	je.company = company
	je.posting_date = posting_date
	je.user_remark = remark or _("Dibuat dari Input Biaya")

	total = 0
	for row in expenses:
		amount = flt(row.get("amount"))
		if amount <= 0:
			frappe.throw(_("Jumlah biaya harus lebih dari 0."))

		validate_expense_account(row.get("account"), company)

		je.append(
			"accounts",
			{
				"account": row.get("account"),
				"debit_in_account_currency": amount,
				"cost_center": cost_center,
				"user_remark": row.get("remark"),
			},
		)
		total += amount

	je.append(
		"accounts",
		{
			"account": source_account,
			"credit_in_account_currency": total,
		},
	)

	je.insert()
	je.submit()
	return je.name


def validate_source_account(account, company):
	account_type, is_group, account_company = frappe.db.get_value(
		"Account", account, ["account_type", "is_group", "company"]
	) or (None, None, None)

	if account_type not in ("Cash", "Bank") or is_group or account_company != company:
		frappe.throw(_("Sumber dana harus akun Kas atau Bank yang tidak berupa grup."))


def validate_expense_account(account, company):
	if not account:
		frappe.throw(_("Akun biaya wajib diisi."))

	account_type, is_group, account_company, account_number = frappe.db.get_value(
		"Account", account, ["account_type", "is_group", "company", "account_number"]
	) or (None, None, None, None)

	if (
		account_type != "Expense Account"
		or is_group
		or account_company != company
		or not (account_number or "").startswith("6")
	):
		frappe.throw(_("Akun {0} bukan akun biaya (Expense Account, nomor diawali 6) yang valid.").format(account))
