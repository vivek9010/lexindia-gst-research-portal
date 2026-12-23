import httpx
base="http://127.0.0.1:3000/backend-api"
print("Health", httpx.get(base+"/health",timeout=10).status_code,flush=True)
r=httpx.post(base+"/live-research",json={"query":"Om Fuels v Pawan Kumar Jeewani"},timeout=90)
print("Brief",r.status_code,flush=True)
if r.is_success:
    data=r.json()
    print((data.get("primary") or {}).get("title"),len(data.get("sections",[])),flush=True)
