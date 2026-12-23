from urllib.request import urlopen
import re
try:
    with urlopen("https://taxinformation.cbic.gov.in/", timeout=15) as response:
        body=response.read().decode("utf-8",errors="replace")
        print(response.status, len(body), body[:250])
        for match in list(re.finditer("08/2026|Central Tax-Amendment|notification",body,re.I))[:8]:
            print(body[max(0,match.start()-80):match.start()+200])
except Exception as e:
    print(type(e).__name__,str(e)[:300])
