// Tombol Input Biaya dan Bayar Reimburse di list Journal Entry.
const journal_entry_settings = frappe.listview_settings["Journal Entry"];
const journal_entry_onload = journal_entry_settings.onload;

journal_entry_settings.onload = function (listview) {
	if (journal_entry_onload) journal_entry_onload.call(this, listview);

	if (frappe.model.can_create("Journal Entry")) {
		listview.page
			.add_inner_button(__("Input Biaya"), () => show_expense_dialog())
			.addClass("gogo-btn-hijau");
		listview.page
			.add_inner_button(__("Bayar Reimburse"), () => show_reimburse_dialog())
			.addClass("gogo-btn-hijau");
	}
};

function account_filter(dialog, filters) {
	return {
		filters: {
			company: dialog.get_value("company"),
			is_group: 0,
			...filters,
		},
	};
}

function sum_expenses(rows) {
	return (rows || []).reduce((total, row) => total + (Number(row.amount) || 0), 0);
}

function show_expense_dialog() {
	const dialog = new frappe.ui.Dialog({
		title: __("Input Biaya"),
		size: "large",
		fields: [
			{
				fieldname: "posting_date",
				label: __("Tanggal"),
				fieldtype: "Date",
				reqd: 1,
				default: frappe.datetime.get_today(),
			},
			{
				fieldname: "company",
				label: __("Perusahaan"),
				fieldtype: "Link",
				options: "Company",
				reqd: 1,
				default: frappe.defaults.get_user_default("Company"),
			},
			{
				fieldname: "paid_by",
				label: __("Dibayar Oleh"),
				fieldtype: "Select",
				options: "Perusahaan\nKaryawan",
				default: "Perusahaan",
				reqd: 1,
				change: () => update_payer(dialog),
			},
			{
				fieldname: "employee",
				label: __("Karyawan"),
				fieldtype: "Link",
				options: "Employee",
				get_query: () => ({ filters: { status: "Active" } }),
			},
			{
				fieldname: "source_account",
				label: __("Sumber Dana (Kas / Bank)"),
				fieldtype: "Link",
				options: "Account",
				reqd: 1,
				get_query: () => account_filter(dialog, { account_type: ["in", ["Cash", "Bank"]] }),
			},
			{
				fieldname: "expenses",
				label: __("Rincian Biaya"),
				fieldtype: "Table",
				reqd: 1,
				in_place_edit: true,
				fields: [
					{
						fieldname: "account",
						label: __("Akun Biaya"),
						fieldtype: "Link",
						options: "Account",
						in_list_view: 1,
						reqd: 1,
						columns: 4,
						get_query: () =>
							account_filter(dialog, {
								account_type: "Expense Account",
							}),
					},
					{
						fieldname: "amount",
						label: __("Jumlah"),
						fieldtype: "Currency",
						in_list_view: 1,
						reqd: 1,
						columns: 2,
						change: () => update_total(dialog),
					},
					{
						fieldname: "remark",
						label: __("Keterangan"),
						fieldtype: "Data",
						in_list_view: 1,
						columns: 3,
					},
				],
			},
			{
				fieldname: "total",
				label: __("Total Biaya"),
				fieldtype: "Currency",
				read_only: 1,
				default: 0,
			},
			{
				fieldname: "remark",
				label: __("Catatan"),
				fieldtype: "Small Text",
			},
			{
				fieldname: "attachment",
				label: __("Lampiran Nota (opsional)"),
				fieldtype: "Attach",
			},
		],
		primary_action_label: __("Simpan"),
		primary_action(values) {
			const expenses = (values.expenses || []).filter((row) => row.account || row.amount);
			const by_employee = values.paid_by === "Karyawan";

			frappe.call({
				method: "gogo_custom.api.journal_entry.create_expense_entry",
				args: {
					posting_date: values.posting_date,
					company: values.company,
					source_account: by_employee ? null : values.source_account,
					employee: by_employee ? values.employee : null,
					attachment: values.attachment || null,
					expenses: expenses.map((row) => ({
						account: row.account,
						amount: row.amount,
						remark: row.remark,
					})),
					remark: values.remark,
				},
				freeze: true,
				callback(r) {
					if (!r.message) return;
					dialog.hide();
					frappe.show_alert({
						message: __("Journal Entry {0} dibuat dan disubmit", [r.message]),
						indicator: "green",
					});
					frappe.set_route("Form", "Journal Entry", r.message);
				},
			});
		},
	});

	dialog.show();
	dialog.$wrapper.find(".modal-dialog").css("max-width", "880px");
	update_payer(dialog);

	// Baris ditambah atau dihapus memicu change pada grid, sedangkan edit jumlah memicu change pada field.
	dialog.fields_dict.expenses.grid.wrapper.on("change", () => update_total(dialog));
	update_total(dialog);
}

function update_payer(dialog) {
	const by_employee = dialog.get_value("paid_by") === "Karyawan";

	dialog.set_df_property("source_account", "hidden", by_employee ? 1 : 0);
	dialog.set_df_property("source_account", "reqd", by_employee ? 0 : 1);
	dialog.set_df_property("employee", "hidden", by_employee ? 0 : 1);
	dialog.set_df_property("employee", "reqd", by_employee ? 1 : 0);
}

function update_total(dialog) {
	const rows = dialog.fields_dict.expenses.grid.get_data();
	dialog.set_value("total", sum_expenses(rows));
}

function show_reimburse_dialog() {
	const dialog = new frappe.ui.Dialog({
		title: __("Bayar Reimburse"),
		size: "extra-large",
		fields: [
			{
				fieldname: "posting_date",
				label: __("Tanggal"),
				fieldtype: "Date",
				reqd: 1,
				default: frappe.datetime.get_today(),
			},
			{
				fieldname: "company",
				label: __("Perusahaan"),
				fieldtype: "Link",
				options: "Company",
				reqd: 1,
				default: frappe.defaults.get_user_default("Company"),
				change: () => load_outstanding(dialog),
			},
			{
				fieldname: "employee",
				label: __("Karyawan"),
				fieldtype: "Link",
				options: "Employee",
				reqd: 1,
				get_query: () => ({ filters: { status: "Active" } }),
				change: () => load_outstanding(dialog),
			},
			{
				fieldname: "source_account",
				label: __("Sumber Dana (Kas / Bank)"),
				fieldtype: "Link",
				options: "Account",
				reqd: 1,
				get_query: () => account_filter(dialog, { account_type: ["in", ["Cash", "Bank"]] }),
			},
			{
				fieldname: "payments",
				label: __("Nota Belum Lunas"),
				fieldtype: "Table",
				reqd: 1,
				in_place_edit: true,
				cannot_add_rows: 1,
				fields: [
					{
						fieldname: "voucher",
						label: __("Nota"),
						fieldtype: "Link",
						options: "Journal Entry",
						in_list_view: 1,
						read_only: 1,
						columns: 2,
					},
					{
						fieldname: "posting_date",
						label: __("Tanggal"),
						fieldtype: "Date",
						in_list_view: 1,
						read_only: 1,
						columns: 2,
					},
					{
						fieldname: "outstanding",
						label: __("Saldo Nota"),
						fieldtype: "Currency",
						in_list_view: 1,
						read_only: 1,
						columns: 2,
					},
					{
						fieldname: "amount",
						label: __("Dibayar"),
						fieldtype: "Currency",
						in_list_view: 1,
						reqd: 1,
						columns: 2,
						change: () => update_reimburse_total(dialog),
					},
					{
						fieldname: "remark",
						label: __("Catatan"),
						fieldtype: "Data",
						in_list_view: 1,
						read_only: 1,
						columns: 4,
					},
				],
			},
			{
				fieldname: "total",
				label: __("Total Dibayar"),
				fieldtype: "Currency",
				read_only: 1,
				default: 0,
			},
			{
				fieldname: "remark",
				label: __("Catatan"),
				fieldtype: "Small Text",
			},
		],
		primary_action_label: __("Simpan"),
		primary_action(values) {
			const payments = (values.payments || [])
				.filter((row) => Number(row.amount) > 0)
				.map((row) => ({ voucher: row.voucher, amount: row.amount }));

			frappe.call({
				method: "gogo_custom.api.journal_entry.create_reimbursement_entry",
				args: {
					posting_date: values.posting_date,
					company: values.company,
					employee: values.employee,
					source_account: values.source_account,
					payments: payments,
					remark: values.remark,
				},
				freeze: true,
				callback(r) {
					if (!r.message) return;
					dialog.hide();
					frappe.show_alert({
						message: __("Journal Entry {0} dibuat dan disubmit", [r.message]),
						indicator: "green",
					});
					frappe.set_route("Form", "Journal Entry", r.message);
				},
			});
		},
	});

	dialog.show();
	dialog.$wrapper.find(".modal-dialog").css("max-width", "960px");
	dialog.fields_dict.payments.grid.wrapper.on("change", () => update_reimburse_total(dialog));
	set_payments(dialog, []);
}

// Nota outstanding diisi otomatis dan seluruh saldonya dianggap dibayar; admin bisa mengubah jumlah atau menghapus baris.
function load_outstanding(dialog) {
	const company = dialog.get_value("company");
	const employee = dialog.get_value("employee");
	if (!company || !employee) return set_payments(dialog, []);

	frappe.call({
		method: "gogo_custom.api.journal_entry.get_outstanding_expenses",
		args: { company: company, employee: employee },
		callback(r) {
			const rows = (r.message || []).map((row) => ({
				voucher: row.voucher,
				posting_date: row.posting_date,
				remark: row.remark,
				outstanding: row.outstanding,
				amount: row.outstanding,
			}));
			set_payments(dialog, rows);
		},
	});
}

function set_payments(dialog, rows) {
	const grid = dialog.fields_dict.payments.grid;
	grid.df.data = rows;
	grid.refresh();
	update_reimburse_total(dialog);
}

function update_reimburse_total(dialog) {
	const rows = dialog.fields_dict.payments.grid.get_data();
	dialog.set_value("total", sum_expenses(rows.map((row) => ({ amount: row.amount }))));
}
