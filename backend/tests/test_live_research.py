from unittest.mock import patch
from app import live_research as live

def test_summary_falls_back_to_source_when_ai_fails():
    source = [{"citation":"Section 83", "heading":"Provisional attachment", "text":"(1) The Commissioner may attach property. (2) The order ceases after one year."}]
    with patch.object(live, "external_available", return_value=True), \
         patch.object(live, "groq_stream", side_effect=RuntimeError("unavailable")):
        brief, generated = live.summarize("section 83", source)
    assert not generated
    assert "Provisional attachment".lower() in brief["summary"].lower()
    assert "one year" in brief["reasoning"]

def test_sample_brief_uses_supplied_case_and_labels_basis():
    act = {"id":"cgst", "title":"CGST", "source":{"url":"https://example.org"}}
    section = {"title":"Section 129", "text":"Indexed text", "html_url":"https://example.org"}
    with patch.object(live, "find_act", return_value=act), \
         patch.object(live, "case_search", return_value=[]), \
         patch.object(live, "news_search", return_value=[]), \
         patch.object(live, "act_sections", return_value=[section]):
        result = live.research("Om Fuels v Pawan Kumar Jeewani")
    assert result["primary"]["title"].startswith("Om Fuels")
    assert result["basis"] == "Supplied case text"
    assert result["brief"]["decision"]
    assert result["sections"][0]["title"] == "Section 129"

def test_missing_sources_do_not_invent_a_brief():
    with patch.object(live, "find_act", return_value=None), \
         patch.object(live, "case_search", return_value=[]), \
         patch.object(live, "news_search", return_value=[]):
        result = live.research("Unknown legal topic")
    assert result["primary"] is None
    assert not result["ai_generated"]
    assert result["out_of_scope"] is True
    assert "GST" in result["brief"]["summary"]

def test_bare_section_search_returns_cross_act_matches():
    samples = [
        {"citation":"Section 67 of the Central Goods and Services Tax Act, 2017","heading":"Power of inspection, search and seizure","text":"Provision text","html_url":"https://example.org/gst/67","cited_in_judgments":[]},
    ]
    with patch.object(live, "cross_act_sections", return_value=samples):
        result=live.research("section 67")
    assert result["primary"] is not None
    assert len(result["sections"])==1
    assert "Central Goods and Services Tax" in result["sections"][0]["title"]

def test_non_gst_queries_are_stopped_before_source_search():
    with patch.object(live, "find_act") as find_act, \
         patch.object(live, "case_search") as case_search, \
         patch.object(live, "keyword_sections") as keyword_sections:
        result=live.research("Arnesh Kumar v State of Bihar")
    find_act.assert_not_called()
    case_search.assert_not_called()
    keyword_sections.assert_not_called()
    assert result["out_of_scope"] is True
    assert result["sections"] == [] and result["cases"] == []

def test_gst_markers_and_bare_sections_are_in_scope():
    assert live.is_gst_query("GST input tax credit")
    assert live.is_gst_query("e-way bill penalty")
    assert live.is_gst_query("section 67")
    assert not live.is_gst_query("Article 21 constitutional remedy")

def test_case_search_drops_non_gst_judgments():
    hits={"data":[
        {"id":"gst","title":"GST input tax credit dispute","search":{"highlight":"CGST Act Section 16"}},
        {"id":"other","title":"Arnesh Kumar v State of Bihar","search":{"highlight":"Section 41 CrPC"}},
    ]}
    with patch.object(live, "get", return_value=hits):
        result=live.case_search("input tax credit")
    assert [h["id"] for h in result] == ["gst"]
