// Tombol Input Biaya di list Journal Entry: pilih akun biaya dan sumber dana, lalu dibuat dan di-submit jadi satu JE.
const journal_entry_settings = frappe.listview_settings["Journal Entry"];
const journal_entry_onload = journal_entry_settings.onload;

journal_entry_settings.onload = function (listview) {
	if (journal_entry_onload) journal_entry_onload.call(this, listview);

	if (frappe.model.can_create("Journal Entry")) {
		listview.page
			.add_inner_button(__("Input Biaya"), () => show_expense_dialog())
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
								account_number: ["like", "6%"],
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
		],
		primary_action_label: __("Simpan"),
		primary_action(values) {
			const expenses = (values.expenses || []).filter((row) => row.account || row.amount);

			frappe.call({
				method: "gogo_custom.api.journal_entry.create_expense_entry",
				args: {
					posting_date: values.posting_date,
					company: values.company,
					source_account: values.source_account,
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

	// Baris ditambah atau dihapus memicu change pada grid, sedangkan edit jumlah memicu change pada field.
	dialog.fields_dict.expenses.grid.wrapper.on("change", () => update_total(dialog));
	update_total(dialog);
}

function update_total(dialog) {
	const rows = dialog.fields_dict.expenses.grid.get_data();
	dialog.set_value("total", sum_expenses(rows));
}
