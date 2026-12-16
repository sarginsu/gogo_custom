// Override ItemSelector.get_item_html dari erpnext: qty stok ditampilkan dengan format angka
// sistem (Number Format & Float Precision).

// Jangan memanggil frappe.require("point-of-sale.bundle.js") di sini. Require kedua yang berjalan bersamaan
// dengan on_page_load erpnext membuat bundle dieksekusi dua kali (asset loader baru mencatat _executed setelah
// script selesai), sehingga erpnext.PointOfSale.* yang dipatch bukan class milik cur_pos.
// Menunggu cur_pos memastikan bundle hanya dieksekusi sekali oleh upstream.
function when_pos_ready(callback) {
	if (window.cur_pos) return callback();
	setTimeout(() => when_pos_ready(callback), 100);
}

when_pos_ready(() => {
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

	// Tombol Checkout di Recent Orders untuk draft: buka draft lalu langsung ke halaman pembayaran.
	// Tombol Email Receipt dihilangkan dari ringkasan transaksi (setelah bayar dan dari Recent Orders).
	const original_get_condition_btn_map =
		erpnext.PointOfSale.PastOrderSummary.prototype.get_condition_btn_map;
	erpnext.PointOfSale.PastOrderSummary.prototype.get_condition_btn_map = function (after_submission) {
		return [
			...original_get_condition_btn_map.call(this, after_submission).map((m) => ({
				...m,
				visible_btns: m.visible_btns.filter((b) => b !== "Email Receipt"),
			})),
			{ condition: !after_submission && this.doc.docstatus === 0, visible_btns: ["Checkout"] },
		];
	};

	const original_add_summary_btns = erpnext.PointOfSale.PastOrderSummary.prototype.add_summary_btns;
	erpnext.PointOfSale.PastOrderSummary.prototype.add_summary_btns = function (map) {
		original_add_summary_btns.call(this, map);
		this.$summary_btns.css("flex-wrap", "wrap");
		// Diikat di sini (bukan di bind_events), karena controller bisa sudah dibuat sebelum patch ini terpasang.
		this.$summary_btns
			.find(".checkout-btn")
			.css({
				flex: "0 0 calc(100% - 2 * var(--margin-xs))",
				height: "48px",
				margin: "20px var(--margin-xs) 0",
				display: "flex",
				"align-items": "center",
				"justify-content": "center",
				"font-size": "17px",
				"background-color": "var(--btn-primary)",
				color: "var(--neutral)",
				"font-weight": 600,
			})
			.on("click", () => {
				const { doctype, name } = this.doc;
				const pos = cur_pos;
				// Mengikuti alur edit-btn, lalu lanjut ke pembayaran seperti tombol Checkout di keranjang.
				pos.toggle_recent_order();
				this.toggle_component(false);
				this.$component.find(".no-summary-placeholder").css("display", "flex");
				this.$summary_wrapper.css("display", "none");
				frappe.run_serially([
					() => pos.make_invoice_frm(doctype),
					() => pos.sync_draft_invoice_to_frm(doctype, name),
					() => pos.frm.refresh(name),
					() => pos.frm.call("reset_mode_of_payments"),
					() => pos.cart.load_invoice(),
					() => pos.toggle_components(true),
					() => pos.save_and_checkout(),
					// Sama seperti handler .checkout-btn bawaan: di layar pembayaran tampilkan Edit Cart, bukan Checkout.
					() => {
						pos.cart.toggle_checkout_btn(false);
						pos.cart.disable_customer_selection();
						pos.cart.allow_discount_change && pos.cart.$add_discount_elem.removeClass("d-none");
					},
				]);
			});
	};

	// Tombol New Invoice di header hanya menampilkan dialog simpan saat keranjang punya perubahan yang belum disimpan.
	// Di luar itu bawaan tidak melakukan apa-apa (keranjang kosong, invoice tersubmit, Recent Orders), jadi langsung buka transaksi baru.
	const original_new_invoice_event = erpnext.PointOfSale.Controller.prototype.new_invoice_event;
	erpnext.PointOfSale.Controller.prototype.new_invoice_event = function () {
		if (!this.$components_wrapper.is(":visible")) return;

		const has_unsaved_items =
			this.frm.doc.items.length !== 0 && (this.frm.is_new() || this.frm.is_dirty());
		if (has_unsaved_items) return original_new_invoice_event.call(this);

		this.load_new_invoice_on_pos();
	};
	// Label tombol header diatur di sini (satu tempat). Ubah label ini untuk menandai versi kode yang aktif di browser.
	const set_new_invoice_btn = (pos) =>
		pos.page.set_primary_action(__("New Order"), pos.new_invoice_event.bind(pos));

	const original_prepare_btns = erpnext.PointOfSale.Controller.prototype.prepare_btns;
	erpnext.PointOfSale.Controller.prototype.prepare_btns = function () {
		original_prepare_btns.call(this);
		set_new_invoice_btn(this);
	};
	// Controller bisa sudah dibuat sebelum patch ini terpasang, jadi tombol header dipasang ulang.
	if (window.cur_pos) set_new_invoice_btn(cur_pos);
});
