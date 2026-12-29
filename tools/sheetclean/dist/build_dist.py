#!/usr/bin/env python3
"""
Build SheetClean local distribution ZIP archives from the single codebase:
  1. SheetClean-BOOTH-ja.zip   (Japanese default, English switchable)
  2. SheetClean-Gumroad-en.zip (English default, Japanese switchable)
The Web edition lives directly in tools/sheetclean/.
"""
import os
import zipfile

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST_DIR = os.path.join(BASE_DIR, 'dist')

INCLUDE_FILES = [
    'index.html',
    'icon.svg',
    'README.md',
    'css/style.css',
    'lib/encoding.js',
    'lib/csv-parser.js',
    'lib/xlsx-codec.js',
    'js/i18n.js',
    'js/engine.js',
    'js/worker-bridge.js',
    'js/presets.js',
    'js/history.js',
    'js/exporter.js',
    'js/app.js',
    'docs/MANUAL_JA.md',
    'docs/MANUAL_EN.md',
    'docs/PRIVACY.md',
    'docs/NOTICE.md',
    'docs/LICENSES.md',
    'samples/sample_customers.csv',
    'samples/sample_products.csv',
    'samples/sample_workbook.xlsx',
]


def make_index_for_lang(html_text, default_lang):
    # Remove Web-edition-only back-to-tools link in standalone local ZIP distributions
    out = html_text.replace(
        '        <a href="/pages/tools.html" id="btn-back-tools" class="hdr-btn hdr-link" data-i18n="btnBackTools">← ツール一覧に戻る</a>\n',
        '',
        1,
    )
    if default_lang == 'en':
        out = out.replace('<html lang="ja" data-default-lang="ja">', '<html lang="en" data-default-lang="en">', 1)
        out = out.replace(
            '<title>SheetClean — 名簿・CSV/Excel データ一括クレンジングツール</title>',
            '<title>SheetClean — Batch Data Cleansing Tool for CSV &amp; Excel</title>',
            1,
        )
    return out


def build_zip(zip_filename, root_folder, default_lang):
    os.makedirs(DIST_DIR, exist_ok=True)
    zip_path = os.path.join(DIST_DIR, zip_filename)

    with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for rel in INCLUDE_FILES:
            src_path = os.path.join(BASE_DIR, *rel.split('/'))
            arc_name = f'{root_folder}/{rel}'
            if rel == 'index.html':
                with open(src_path, 'r', encoding='utf-8') as f:
                    html = f.read()
                zf.writestr(arc_name, make_index_for_lang(html, default_lang).encode('utf-8'))
            else:
                zf.write(src_path, arc_name)

    size_kb = os.path.getsize(zip_path) / 1024
    print(f'Built {zip_path} ({size_kb:.1f} KB, {len(INCLUDE_FILES)} files)')
    return zip_path


if __name__ == '__main__':
    ja_zip = build_zip('SheetClean-BOOTH-ja.zip', 'SheetClean-ja', 'ja')
    en_zip = build_zip('SheetClean-Gumroad-en.zip', 'SheetClean-en', 'en')

    # Verify both archives integrity & default lang attribute
    for zp, expected_lang in [(ja_zip, 'data-default-lang="ja"'), (en_zip, 'data-default-lang="en"')]:
        with zipfile.ZipFile(zp, 'r') as zf:
            bad = zf.testzip()
            assert bad is None, f'Corrupt entry in {zp}: {bad}'
            idx_name = [n for n in zf.namelist() if n.endswith('/index.html')][0]
            html_content = zf.read(idx_name).decode('utf-8')
            assert expected_lang in html_content, f'Missing {expected_lang} in {zp}'
            assert 'btn-back-tools' not in html_content, f'Web-only back link leaked into {zp}'
    print('Both ZIP distributions verified cleanly.')
