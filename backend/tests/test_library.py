import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.library import detect_entries, extract_court, extract_sections, tag_entry


def test_tagging_from_highlight():
    tags = tag_entry("Missing e-invoice with invoice, E-Way Bill and LR showed no evasion intent; Section 129 penalty set aside — Tri. - GST - Lucknow")
    assert "Section 129" in tags["sections"]
    assert tags["court"] == "GSTAT - Lucknow"
    assert "E-Way Bill" in tags["topics"] and "Penalty" in tags["topics"]


def test_sections_and_court():
    assert extract_sections("refund under Sec. 54, read with Rule 89") == ["Section 54", "Rule 89"]
    assert extract_court("SLP not pressed — S.C.") == "Supreme Court"
    assert extract_court("eligible — Mad. H.C.") == "Madras High Court"


def test_detect_entries():
    text = "HIGHLIGHTS\n☑ Inspection in GST (Section 67) ............ J11\nshort\n☑ CBIC proposals to shield genuine buyers from ITC loss ............ J16"
    found = detect_entries(text)
    assert found[0][1] == "J11" and "Section 67" in found[0][0]
    assert len(found) == 2
