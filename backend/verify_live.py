from app.live_research import research, news_search
from time import monotonic
import sys
if len(sys.argv)>1:
    result=news_search(" ".join(sys.argv[1:]))
    print(result["status"], len(result["items"]), flush=True)
    for item in result["items"][:3]:
        print(item["title"], item["url"], flush=True)
    raise SystemExit
for query in ["Om Fuels v Pawan Kumar Jeewani", "CGST Act section 129", "Constitution Article 21", "Arnesh Kumar v State of Bihar"]:
    start=monotonic()
    try:
        r=research(query)
        print(query, "primary:", (r["primary"] or {}).get("title"), "sections:", len(r["sections"]),
              "cases:",len(r["cases"]), "news:",len(r["news"]), "AI:",r["ai_generated"],
              "seconds:",round(monotonic()-start,1),flush=True)
    except Exception as e:
        print(query, type(e).__name__, str(e)[:250], flush=True)
