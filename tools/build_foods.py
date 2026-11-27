# 日本食品標準成分表（八訂）増補2023年（文部科学省）の Excel から、アプリ用の foods.json を作る。
# 使い方: python -I tools/build_foods.py <ch2.xlsx> <出力先 foods.json>
# 出典: 文部科学省「日本食品標準成分表（八訂）増補2023年」（CC BY 4.0 互換の政府標準利用規約）。
#       可食部 100g あたりのエネルギー(kcal)のみを取り出し、加工している。
import json
import re
import sys

import openpyxl

src, dst = sys.argv[1], sys.argv[2]
wb = openpyxl.load_workbook(src, read_only=True, data_only=True)
ws = wb[wb.sheetnames[0]]  # 全食品の一覧シート

out = []
for i, row in enumerate(ws.iter_rows(values_only=True)):
    if i < 12:  # 見出し行を飛ばす
        continue
    code, name, kcal = row[1], row[3], row[6]
    if not code or not name:
        continue
    # kcal は数値のほか "(343)"（推定値）や "-"、"Tr" が入る
    m = re.search(r"\d+(\.\d+)?", str(kcal))
    if not m:
        continue
    v = float(m.group(0))
    n = re.sub(r"\s+", " ", str(name).replace("　", " ")).strip()
    out.append([n, round(v)])

with open(dst, "w", encoding="utf-8") as f:
    json.dump({"src": "日本食品標準成分表（八訂）増補2023年 文部科学省", "f": out}, f, ensure_ascii=False, separators=(",", ":"))
print(len(out), "foods")
