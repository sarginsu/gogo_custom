// Override ItemSelector.get_item_html dari erpnext: qty stok ditampilkan dengan format angka
// sistem (Number Format & Float Precision).
// Bundle point-of-sale belum tentu sudah termuat saat file ini dievaluasi, jadi tunggu dulu.
frappe.require("point-of-sale.bundle.js", () => {
	function format_qty(qty) {
		const precision = cint(frappe.defaults.get_default("float_precision")) || 3;
		const factor = 10 ** precision;
		const rounded = Math.round(qty * factor) / factor;
		const decimals = String(rounded).split(".")[1]?.length || 0;
		return format_number(rounded, null, decimals);
	}

	const original_render_cart_item = erpnext.PointOfSale.ItemCart.prototype.render_cart_item;
	erpnext.PointOfSale.ItemCart.prototype.render_cart_item = function (item_data, $item_to_update) {
		original_render_cart_item.call(this, item_data, $item_to_update);
		this.get_cart_item(item_data)
			.find(".item-qty span")
			.text(format_qty(flt(item_data.qty)) + " " + (item_data.uom || ""));
	};

	const original_get_item_html = erpnext.PointOfSale.PastOrderSummary.prototype.get_item_html;
	erpnext.PointOfSale.PastOrderSummary.prototype.get_item_html = function (doc, item_data) {
		return original_get_item_html.call(this, doc, { ...item_data, qty: format_qty(flt(item_data.qty)) });
	};

	erpnext.PointOfSale.ItemSelector.prototype.get_item_html = function (item) {
		const me = this;

		// eslint-disable-next-line no-unused-vars
		function sanitize_item_data(item) {
			return Object.fromEntries(
				Object.entries(item).map(([key, value]) => [
					key,
					typeof value === "string" ? frappe.utils.escape_html(value) : value,
				])
			);
		}
		const sanitize_item = sanitize_item_data(item);
		const {
			item_code,
			stock_uom,
			item_name,
			item_image,
			serial_no,
			batch_no,
			barcode,
			actual_qty,
			uom,
			price_list_rate,
		} = sanitize_item;
		const precision = flt(price_list_rate, 2) % 1 != 0 ? 2 : 0;
		let indicator_color;
		let qty_to_display = actual_qty;

		if (item.is_stock_item) {
			indicator_color = actual_qty > 10 ? "green" : actual_qty <= 0 ? "red" : "orange";
			if (Math.round(qty_to_display) > 999) {
				qty_to_display = Math.round(qty_to_display) / 1000;
				qty_to_display = qty_to_display.toFixed(1) + "K";
			} else {
				qty_to_display = format_qty(actual_qty);
			}
		} else {
			indicator_color = "";
			qty_to_display = "";
		}

		function get_item_image_html() {
			if (me.hide_images) return "";
			if (item_image) {
				return `<div class="item-qty-pill">
							<span class="indicator-pill whitespace-nowrap ${indicator_color}">${qty_to_display}</span>
						</div>
						<div class="item-display">
							<img
								onerror="cur_pos.item_selector.handle_broken_image(this)"
								class="item-img" src="${item_image}"
								alt="${item_name}"
							>
						</div>`;
			} else {
				return `<div class="item-qty-pill">
							<span class="indicator-pill whitespace-nowrap ${indicator_color}">${qty_to_display}</span>
						</div>
						<div class="item-display abbr">${frappe.get_abbr(item_name)}</div>`;
			}
		}

		return `<div class="item-wrapper"
				data-item-code="${item_code}" data-serial-no="${serial_no}"
				data-batch-no="${batch_no}" data-uom="${uom}"
				data-rate="${price_list_rate || 0}"
				data-stock-uom="${stock_uom}"
				title="${item_name}">

				${get_item_image_html()}

				<div class="item-detail">
					<div class="item-name">
						${!me.hide_images ? frappe.ellipsis(item_name, 18) : item_name}
					</div>
					${
						!me.hide_images
							? `<div class="item-rate">
								${frappe.utils.escape_html(format_currency(price_list_rate, item.currency, precision)) || 0} / ${uom}
							</div>`
							: `
							<div class="item-price">${
								frappe.utils.escape_html(
									format_currency(price_list_rate, item.currency, precision)
								) || 0
							}</div>
							<div class="item-uom">${uom}</div>
							<div class="item-qty-available">${qty_to_display || "Non stock item"}</div>
							`
					}
				</div>
			</div>`;
	};
});
