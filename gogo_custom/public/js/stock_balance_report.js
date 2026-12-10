// Sembunyikan filter report yang tidak dipakai. Nilai default tetap dikirim ke server.
const HIDDEN_FILTERS = {
	"Stock Balance": [
		"valuation_field_type",
		"include_uom",
		"show_alt_uom_balance",
		"show_variant_attributes",
		"show_stock_ageing_data",
		"ignore_closing_balance",
		"show_dimension_wise_stock",
	],
	"Stock Ledger": ["valuation_field_type", "include_uom", "segregate_serial_batch_bundle"],
};

function when_query_report_ready(callback) {
	if (frappe.views && frappe.views.QueryReport) return callback();
	setTimeout(() => when_query_report_ready(callback), 100);
}

when_query_report_ready(() => {
	const original_setup_filters = frappe.views.QueryReport.prototype.setup_filters;

	frappe.views.QueryReport.prototype.setup_filters = function (...args) {
		const result = original_setup_filters.apply(this, args);

		const hidden = HIDDEN_FILTERS[this.report_name] || [];
		(this.filters || []).forEach((filter) => {
			if (hidden.includes(filter.df.fieldname)) {
				filter.toggle(false);
			}
		});

		return result;
	};
});
