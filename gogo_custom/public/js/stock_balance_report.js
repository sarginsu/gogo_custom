// Sembunyikan filter Stock Balance yang tidak dipakai. Nilai default tetap dikirim ke server.
const STOCK_BALANCE_HIDDEN_FILTERS = [
	"valuation_field_type",
	"include_uom",
	"show_alt_uom_balance",
	"show_variant_attributes",
	"show_stock_ageing_data",
	"ignore_closing_balance",
	"show_dimension_wise_stock",
];

function when_query_report_ready(callback) {
	if (frappe.views && frappe.views.QueryReport) return callback();
	setTimeout(() => when_query_report_ready(callback), 100);
}

when_query_report_ready(() => {
	const original_setup_filters = frappe.views.QueryReport.prototype.setup_filters;

	frappe.views.QueryReport.prototype.setup_filters = function (...args) {
		const result = original_setup_filters.apply(this, args);

		if (this.report_name === "Stock Balance") {
			(this.filters || []).forEach((filter) => {
				if (STOCK_BALANCE_HIDDEN_FILTERS.includes(filter.df.fieldname)) {
					filter.toggle(false);
				}
			});
		}

		return result;
	};
});
