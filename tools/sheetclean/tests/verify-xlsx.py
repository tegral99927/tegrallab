#!/usr/bin/env python3
"""
Generate tools/sheetclean/samples/sample_workbook.xlsx using openpyxl
and cross-verify XLSX interoperability (both openpyxl -> SheetClean and SheetClean -> openpyxl).
"""
import csv
import os
import sys
import openpyxl

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAMPLES_DIR = os.path.join(BASE_DIR, 'samples')


def generate_sample_workbook():
    wb = openpyxl.Workbook()

    # Sheet 1: Customers
    ws1 = wb.active
    ws1.title = '顧客名簿_Customers'
    with open(os.path.join(SAMPLES_DIR, 'sample_customers.csv'), 'r', encoding='utf-8', newline='') as f:
        for r_idx, row in enumerate(csv.reader(f), start=1):
            for c_idx, val in enumerate(row, start=1):
                cell = ws1.cell(row=r_idx, column=c_idx, value=val)
                cell.number_format = '@'

    # Sheet 2: EC Products
    ws2 = wb.create_sheet(title='商品リスト_Products')
    with open(os.path.join(SAMPLES_DIR, 'sample_products.csv'), 'r', encoding='utf-8', newline='') as f:
        for r_idx, row in enumerate(csv.reader(f), start=1):
            for c_idx, val in enumerate(row, start=1):
                cell = ws2.cell(row=r_idx, column=c_idx, value=val)
                cell.number_format = '@'

    out_path = os.path.join(SAMPLES_DIR, 'sample_workbook.xlsx')
    wb.save(out_path)
    print(f'Generated {out_path} ({os.path.getsize(out_path)} bytes)')
    return out_path


def verify_exported_xlsx(path):
    wb = openpyxl.load_workbook(path, data_only=True)
    assert len(wb.sheetnames) >= 1, 'Expected at least 1 sheet'
    ws = wb.active
    rows = [[cell.value if cell.value is not None else '' for cell in row] for row in ws.iter_rows()]
    assert rows[0][0] == '顧客ID', f'Unexpected header: {rows[0]}'
    assert rows[1][0] == '00101', f'Leading zero lost in XLSX export: {rows[1][0]!r}'
    assert rows[1][5] == '001-0001', f'Postal leading zero lost: {rows[1][5]!r}'
    assert rows[2][1] == "'=SUM(1,2)", f'CSV injection guard failed in XLSX: {rows[2][1]!r}'
    print(f'openpyxl verified exported XLSX ({path}): {len(rows)} rows, leading zeros & injection guard intact.')


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == '--verify':
        verify_exported_xlsx(sys.argv[2])
    else:
        generate_sample_workbook()
