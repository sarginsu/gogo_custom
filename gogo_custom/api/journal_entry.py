import frappe
from frappe import _
from frappe.utils import flt

UTANG_KARYAWAN = "Utang Karyawan"


@frappe.whitelist()
def create_expense_entry(
	posting_date, company, source_account=None, expenses=None, remark=None, employee=None, attachment=None
):
	"""Membuat dan men-submit satu Journal Entry dari form Input Biaya di list Journal Entry.

	Jika employee diisi, biaya dicatat sebagai utang ke karyawan (akun Utang Karyawan, party Employee).
	"""
	if isinstance(expenses, str):
		expenses = frappe.parse_json(expenses)

	if employee:
		credit_account = get_utang_karyawan_account(company)
	else:
		validate_source_account(source_account, company)
		credit_account = source_account

	if not expenses:
		frappe.throw(_("Isi minimal satu baris biaya."))

	cost_center = frappe.get_cached_value("Company", company, "cost_center")

	je = frappe.new_doc("Journal Entry")
	je.voucher_type = "Journal Entry"
	je.company = company
	je.posting_date = posting_date
	je.user_remark = remark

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

	credit_row = {"account": credit_account, "credit_in_account_currency": total}
	if employee:
		credit_row.update({"party_type": "Employee", "party": employee})
	je.append("accounts", credit_row)

	je.insert()
	if attachment:
		attach_to_journal_entry(attachment, je.name)
	je.submit()
	return je.name


@frappe.whitelist()
def get_outstanding_expenses(company, employee):
	"""Nota biaya karyawan (JE yang mengkredit Utang Karyawan) yang belum dilunasi."""
	account = get_utang_karyawan_account(company)

	notas = frappe.db.sql(
		"""
		SELECT je.name AS voucher, je.posting_date, je.user_remark AS remark,
			jea.credit_in_account_currency AS amount
		FROM `tabJournal Entry Account` jea
		INNER JOIN `tabJournal Entry` je ON je.name = jea.parent
		WHERE je.docstatus = 1
			AND je.company = %(company)s
			AND jea.account = %(account)s
			AND jea.party_type = 'Employee'
			AND jea.party = %(employee)s
			AND jea.credit_in_account_currency > 0
		ORDER BY je.posting_date, je.name
		""",
		{"company": company, "account": account, "employee": employee},
		as_dict=True,
	)

	paid_rows = frappe.db.sql(
		"""
		SELECT jea.reference_name AS voucher, SUM(jea.debit_in_account_currency) AS paid
		FROM `tabJournal Entry Account` jea
		INNER JOIN `tabJournal Entry` je ON je.name = jea.parent
		WHERE je.docstatus = 1
			AND je.company = %(company)s
			AND jea.account = %(account)s
			AND jea.party_type = 'Employee'
			AND jea.party = %(employee)s
			AND jea.reference_type = 'Journal Entry'
		GROUP BY jea.reference_name
		""",
		{"company": company, "account": account, "employee": employee},
		as_dict=True,
	)
	paid = {row.voucher: flt(row.paid) for row in paid_rows}

	result = []
	for nota in notas:
		outstanding = flt(nota.amount) - paid.get(nota.voucher, 0)
		if outstanding > 0:
			nota.outstanding = outstanding
			result.append(nota)
	return result


@frappe.whitelist()
def create_reimbursement_entry(posting_date, company, employee, source_account, payments, remark=None):
	"""Membuat dan men-submit satu Journal Entry pelunasan utang karyawan dari form Bayar Reimburse."""
	if isinstance(payments, str):
		payments = frappe.parse_json(payments)

	validate_source_account(source_account, company)
	account = get_utang_karyawan_account(company)

	if not payments:
		frappe.throw(_("Pilih minimal satu nota yang dibayar."))

	outstanding = {row.voucher: flt(row.outstanding) for row in get_outstanding_expenses(company, employee)}

	paying = {}
	for row in payments:
		voucher = row.get("voucher")
		amount = flt(row.get("amount"))
		if amount <= 0:
			frappe.throw(_("Jumlah pembayaran harus lebih dari 0."))

		paying[voucher] = paying.get(voucher, 0) + amount
		if voucher not in outstanding:
			frappe.throw(_("Nota {0} tidak memiliki saldo belum lunas untuk karyawan ini.").format(voucher))
		if paying[voucher] > outstanding[voucher]:
			frappe.throw(_("Jumlah bayar untuk {0} melebihi saldo nota yang belum lunas.").format(voucher))

	je = frappe.new_doc("Journal Entry")
	je.voucher_type = "Journal Entry"
	je.company = company
	je.posting_date = posting_date
	je.user_remark = remark

	total = 0
	for voucher, amount in paying.items():
		je.append(
			"accounts",
			{
				"account": account,
				"debit_in_account_currency": amount,
				"party_type": "Employee",
				"party": employee,
				"reference_type": "Journal Entry",
				"reference_name": voucher,
			},
		)
		total += amount

	je.append("accounts", {"account": source_account, "credit_in_account_currency": total})

	je.insert()
	je.submit()
	return je.name


def get_utang_karyawan_account(company):
	account = frappe.db.get_value(
		"Account", {"company": company, "account_name": UTANG_KARYAWAN, "is_group": 0}, "name"
	)
	if not account:
		frappe.throw(_("Akun {0} belum ada di {1}.").format(UTANG_KARYAWAN, company))
	return account


def attach_to_journal_entry(file_url, journal_entry):
	file_name = frappe.db.get_value("File", {"file_url": file_url}, "name")
	if not file_name:
		frappe.throw(_("Lampiran tidak ditemukan."))

	frappe.db.set_value(
		"File", file_name, {"attached_to_doctype": "Journal Entry", "attached_to_name": journal_entry}
	)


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
