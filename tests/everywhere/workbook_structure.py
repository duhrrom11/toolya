"""Verify the shipped workbook package and formulas, not Microsoft Excel execution."""
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
import math

ROOT = Path(__file__).resolve().parents[2] / "everywhere" / "downloads"
NS = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}

def inspect(name):
    with ZipFile(ROOT / name) as package:
        assert package.testzip() is None
        assert not any("vbaproject" in n.lower() or "externallinks" in n.lower() or "connections" in n.lower() for n in package.namelist())
        for n in package.namelist():
            if n.endswith(".rels"):
                assert not any(e.get("TargetMode") == "External" for e in ET.fromstring(package.read(n)))
        sheet = ET.fromstring(package.read("xl/worksheets/sheet1.xml"))
        cells = {c.attrib["r"]: c for c in sheet.findall(".//s:c", NS)}
        formulas = {k: c.findtext("s:f", None, NS) for k, c in cells.items() if c.find("s:f", NS) is not None}
        assert len(formulas) == 54, name
        vals = {k: c.findtext("s:v", None, NS) for k, c in cells.items()}
        assert math.isclose(float(vals["B12"]), (20/26)**2, rel_tol=1e-12)
        for k, expected in {"D16":177.51,"D17":118.34,"D18":88.76}.items():
            assert math.isclose(float(vals[k]), expected, abs_tol=1e-9)
        assert any(v.get("sqref") == "B5:C5" and v.get("type") == "list" and v.findtext("s:formula1", None, NS) == '"Rund,Rechteckig"' for v in sheet.findall(".//s:dataValidation", NS))
        return formulas

old = inspect("Toolya-Backstudio.xlsx")
new = inspect("Toolya-Backstudio-1.1.xlsx")
for addr in ("B10", "C10", "B12", "B13"):
    assert old[addr] == new[addr], addr
for row in range(16, 66):
    addr = f"D{row}"
    expected = f'IFERROR(IF(ISBLANK(B{row}),"",IF(AND(ISNUMBER($B$12),ISNUMBER(B{row}),B{row}>=0,B{row}<=1000000),ROUND(B{row}*$B$12,2),"Prüfen")),"Prüfen")'
    assert new[addr] == expected, addr
    assert old[addr].replace(f'IF(B{row}="",', f'IF(ISBLANK(B{row}),') == expected, addr
print("Workbook packages: CRC, no external links/macros, 54 formulas, shape validation, sample caches and all 50 updated formulas verified")
