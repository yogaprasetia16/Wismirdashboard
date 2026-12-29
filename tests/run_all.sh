#!/bin/bash
# Runs every test. Needs Node + Playwright with Chromium (require('playwright') must work).
# Usage: bash tests/run_all.sh        (from anywhere)
cd "$(dirname "$0")"
fails=0; SRV=""
start(){ stop; node fake_sheets_server.js > /dev/null 2>&1 & SRV=$!; sleep 1; }
stop(){ [ -n "$SRV" ] && kill $SRV 2>/dev/null; SRV=""; sleep 0.3; }
run(){ echo "== $1"; out=$(timeout 180 "${@:2}" 2>&1); echo "$out" | grep -E "FAIL|ERR|ERROR|ALL PASSED|all good|problem"; echo "$out" | grep -qE "ALL PASSED|all good" || fails=$((fails+1)); }
run "Code.gs PIN menu" node pin_test.js
run "dashboard smoke (no browser)" node smoke.js ../dashboard.html
start; run "POS + dashboard sync (e2e)" node e2e.js
start; run "dashboard multi-device conflict" node conflict.js
start; run "dashboard PIN lock" node lock.js
start; run "dashboard Sync (tap the logo) animation" node dash_ui.js
start; run "new dashboard + old Code.gs (no data loss)" node compat.js
start; run "dashboard import products from a spreadsheet" node dash_import.js
start; run "dashboard Production › Supplier recap + paid" node supplier.js
start; run "store types, online stock source, products per store" node stores.js
start; run "POS: sales sent right away in the background" node pos_live.js
start; run "POS: shift left open is closed by the tablet after 23:00" node pos_autoclose.js
start; run "POS: two windows on one tablet, lost receipt taken back from the Sheet" node pos_two_windows.js
start; run "POS › Audit + Request: catalog photos, status per store and size, Request page" node pos_audit.js
start; run "POS Request › Kirim foto: Drive + POS Foto, other stores see it, delete, nightly clean-up (Code.gs v33)" node pos_photo.js
start; run "POS page updates itself when idle (no reload during a sale / pop up)" node pos_update.js
start; run "POS header, Shift cards, Owner page, Request page" node pos_header.js
start; run "POS payment methods per tablet + QRIS dynamic QR + pop ups close only with X" node pos_qris.js
start; run "QRIS column in the shift recap, only where QRIS is active" node shift_qris.js
start; run "Settings > Payment (accounts, EDC, QRIS per store) pulled by tablets, Transfer/EDC/QRIS/extra types at the cashier" node pay_settings.js
start; run "service worker keeps the wismir.id photos on the tablet" node sw_photos.js
start; run "POS: old history (3 months) dropped on the tablet, stock unchanged" node pos_prune.js
start; run "POS Audit: sharp photos (full picture ready before shown, neighbours ahead, cards swapped), no extra download on 1x / data saver" node pos_sharp.js
start; run "Operational › Audit: read-only recap of the tablets' audit" node dash_audit.js
start; run "Device keys + PIN lock (Code.gs v28)" node device_lock.js
start; run "Settings: registered devices + Start fresh with PIN and backup (Code.gs v29)" node dash_devices.js
start; run "Operational › Stock › History: period filter, Without sales default, edit a move" node dash_hist_edit.js
start; run "Backups + Restore (Code.gs v30)" node backup_restore.js
start; run "Code.gs v16: tablets pull only changed rows" node pull_since.js
start; run "POS: a request that never answers does not stop sending" node pos_hang.js
start; run "Report: POS months ranked by rupiah per product, a colour per category" node product_value.js
start; run "Overview › New transaction: a sale entered without a tablet" node manual_sale.js
start; run "New sale: price column, products per store; supplier bills as reminders" node sale_supp_reminder.js
start; run "COGS history: past months keep the old COGS" node cogs_history.js
start; run "Overview: sales of the last 7 days + today" node overview_sales.js
start; run "stock table: tap a number to count; POS history filter" node stock_cell.js
start; run "Operational › Expense › Annually" node annual.js
start; run "Finance › Financial › Valuation" node valuation.js
start; run "Finance › Sales: import history + monthly recap" node sales.js
start; run "Finance › Report + Financial (sample data)" node finance_report.js
start; run "reminder links (website or dashboard page)" node task_link.js
start; run "Finance tabs: Income / Expense" node finance_tabs.js
start; run "Finance › Expense: import + recap" node expenses.js
start; run "Operational › Expense + recurring" node ops_expense.js
start; run "phone bottom bar: round indicator" node nav_circle.js
start; run "phone: category list + slide the bottom bar" node phone_ui.js
start; run "safety net: emptied Sheet tab is restored" node empty_guard.js
start; run "expense list grouped per day" node exp_days.js
start; run "Production › Purchasing: import + year/month list" node purchases.js
start; run "saves send only changed tabs" node sync_changed.js
start; run "Production › Manufacturing: import + SKU names" node manufacturing.js
start; run "Production › Supplier: import past payments" node supplier_import.js
start; run "Production: one year dropdown for all columns" node prod_year.js
start; run "Operational › Stock: import stock count (opname)" node stock_count.js
start; run "install as app / offline" node pwa.js
start; run "POS menu, price sheet, sounds, printer" node pos_ui.js
start; run "POS stock history: no sales, owner edits" node pos_stock.js
start; run "POS brand + category names, one-tap Simpan" node pos_brand.js
start; run "POS stock proof photo: Drive upload, read back, 3-day clean-up (Code.gs v36)" node pos_stock_photo.js
start; run "POS receipts: change payment / cancel, no owner mode" node pos_receipt.js
start; run "POS printer over Bluetooth LE (no Web Serial)" node pos_ble.js
start; run "POS printer auto-connect" node pos_autoconnect.js
start; run "POS printer list: Cara sambung (LE) + clear messages" node pos_btlist.js
start; run "Marketing › Website: manage the wismir.id catalog" node web_catalog.js
start; run "Marketing › Content (ideas, photos, prompt + text, week filter) + Staff store + POS shift list per store" node content_tab.js
run "Weekly content Telegram notice (Code.gs kontenNotifCek, no server needed)" node content_notif.js
start; run "Daily sales recap to Telegram (Code.gs rekapBuat)" node daily_recap.js
start; run "Daily recap hour in Settings > Data (Code.gs v31)" node recap_time.js
stop
echo; [ $fails -eq 0 ] && echo "EVERYTHING PASSED" || echo "$fails SUITE(S) FAILED"; exit $fails
