# SheetClean User Manual (English)

SheetClean is a local, browser-based batch data cleansing tool for cleaning customer rosters, contact lists, and product spreadsheets in CSV, TSV, and Excel (`.xlsx`) formats without coding.

---

## 1. Getting Started & Layout

If you are using the local ZIP edition, extract all files from the ZIP archive and double-click `index.html` to open it in your browser (Chrome, Edge, Firefox, or Safari). No internet connection is required.

The interface is organized into 7 clear sections:
1. **Header**: Local-only privacy badge, Light/Dark theme switch, JA/EN language switch, Guide & Notices, and **Clear All Data** button.
2. **Load Data**: Drag & drop or file picker for CSV/TSV/XLSX, direct paste from Excel/Google Sheets, encoding & delimiter settings, header row toggle, and XLSX sheet selector.
3. **Data Quality Summary**: Row/column counts, duplicate rows, blank cells & blank rate, invalid/needs-review cells, modified cell count, and per-column unique/blank/issue breakdown.
4. **Cleansing Tools**: Presets, Duplicates, Text Cleansing, Blanks & Missing, Roster & Contacts, and Columns & Rows.
5. **Data Preview & Edit Table**: Search, issue-based filtering, pagination with row jump, direct cell editing, and accessible color + symbol badges.
6. **Processing History**: Undo/Redo, Restore Original, Before/After comparison, Recipe JSON export, and Replay on another file.
7. **Export Data**: CSV, TSV, XLSX, JSON, Clipboard (TSV), encoding choice, subset selection (Cleaned / Errors Only / Duplicates Only), CSV Injection protection, and Cleansing Report (`.md`).

---

## 2. Basic Workflow

### Step 1: Load Your Dataset
- Drag and drop a `.csv`, `.tsv`, or `.xlsx` file, or click **Choose File**.
- To paste directly from Excel or Google Sheets, click **Paste from Excel / Google Sheets**.
- If Japanese text looks garbled, switch **Encoding** (e.g. `Shift_JIS (CP932)` or `UTF-8`) and click **Apply & Reload**.
- For multi-sheet `.xlsx` files, switch sheets using the **XLSX Sheet** dropdown.
- Your source file is never overwritten directly.

### Step 2: Inspect the Data Quality Summary
- Immediately after loading, SheetClean calculates duplicates, blanks, potential format issues, and per-column unique counts.
- Click any metric card (such as **Duplicate Rows** or **Invalid / Review**) or click counts in the per-column breakdown table to filter matching rows in the table.

### Step 3: Select Target Scope & Cleanse Safely
- Use the **Target Scope** bar at the top of the Cleansing Panel to choose **All Columns** or **Selected Columns Only**. Selecting specific columns prevents unintended edits to unrelated fields.
- Use **Preview Changes** before applying text replacements, regex replacements, phone/postal/date standardization, or row deletions. Large deletions automatically display a confirmation preview.

### Step 4: Review Diffs & Export
- Cell status is marked by both color and text symbols:
  - `[MOD]` (green): Modified from original value
  - `[!]` (red): Invalid format or needs manual review (hover to see the reason)
  - `[DUP]` (blue): Duplicate row
  - `[∅]` (gray): Blank cell
- Click any cell to edit it directly (every edit is recorded in Undo/Redo history).
- Click **Compare Before/After** to review all changes, then download your cleaned file, error list, duplicates list, or Cleansing Report.

---

## 3. Practical Cleansing Examples

### Example A: Cleaning a Customer Roster (`samples/sample_customers.csv`)
1. Load `samples/sample_customers.csv` (or click **Load Sample (Customer Roster)**).
2. In the **Presets** tab, run **Customer List Cleanup** and confirm the auto-detected Email and Phone columns.
   - Leading/trailing and repeated spaces are cleaned.
   - Full-width Japanese phone digits such as `０９０−１２３４−５６７８` become `090-1234-5678` (leading zero preserved).
   - Ambiguous landline numbers whose area-code split cannot be determined reliably (e.g. `0422123456`) are NOT guessed; they are flagged `[!]` for manual review.
3. In **Roster & Contacts**, select the Postal Code column and run **Standardize with Hyphen** (`〒００１ー０００１` → `001-0001`, preserving leading zeros).
4. Select the Date column and run **Unify Date Format (`YYYY-MM-DD`)**:
   - Unambiguous dates (`2025/4/1`, `令和7年4月2日`, `2025.04.05`) are unified cleanly.
   - Ambiguous dates (`03/04/2025`) and invalid calendar dates (`2025-02-30`) are left unchanged and flagged for review.
5. Export **Error / Needs-Review Rows Only** (which appends a `Validation_Issue` reason column) for manual follow-up, and export **Cleaned Data (Exclude Flagged Error Rows)** with **CSV Injection Protection** enabled.

### Example B: Cleaning an EC Product Sheet (`samples/sample_products.csv`)
1. Load `samples/sample_products.csv`.
2. Run the **EC Product List Cleanup** preset with the SKU / Product Code column selected.
   - Embedded newlines, tabs, and excess whitespace are removed; leading zeros in SKUs like `000451` stay intact.
   - Duplicate SKU rows are highlighted immediately.
3. In **Blanks & Missing**, run **Unify Missing Tokens** to turn `N/A` and `NULL` into clean empty cells.
4. Click **Export Recipe JSON** in Processing History so you can replay the exact same steps on next month's product sheet via **Apply Recipe JSON**.

---

## 4. Clearing Sensitive Data After Use

When finished working with personal data, click **Clear All Data** in the top-right header (or close the browser tab) to wipe all loaded data and history from memory.
