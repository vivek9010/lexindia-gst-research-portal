import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.database import Base
from app.main import app, db

@pytest.fixture
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread":False}, poolclass=StaticPool)
    factory = sessionmaker(bind=engine, expire_on_commit=False)
    Base.metadata.create_all(engine)
    def test_db():
        with factory() as session:
            yield session
    app.dependency_overrides[db] = test_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    engine.dispose()

def test_research_journey(client):
    assert client.get("/api/health").json()["status"] == "ok"
    description = "I purchased a truck with a 150,000 KM warranty. At 50,000 KM, the engine stopped working. The service centre refused repair, saying the engine warranty only covers 40,000 KM."
    response = client.post("/api/research", json={"description":description})
    assert response.status_code == 201
    research = response.json()
    assert research["status"] == "review"
    assert {"label":"Reported failure mileage","value":"50,000 KM"} in research["facts"]
    assert {"label":"Reported engine warranty limit","value":"40,000 KM"} in research["facts"]
    rid = research["id"]
    response = client.post(f"/api/research/{rid}/analyse",json={"facts":research["facts"],"answers":{"Purchase date":"2024"}})
    assert response.status_code == 200
    result = response.json()
    assert result["status"] == "complete"
    assert any(d["id"] == "consumer-service" for d in result["results"])
    assert client.get(f"/api/research/{rid}/report").json()["answers"]["Purchase date"] == "2024"
    assert len(client.get("/api/research").json()) == 1
    assert client.delete(f"/api/research/{rid}").status_code == 200
    assert client.get(f"/api/research/{rid}").status_code == 404

def test_saved_documents(client):
    assert client.post("/api/saved-documents",json={"document_id":"consumer-service"}).status_code == 200
    assert client.get("/api/saved-documents").json()[0]["id"] == "consumer-service"
    assert client.delete("/api/saved-documents/consumer-service").status_code == 200
    assert client.get("/api/saved-documents").json() == []
    assert client.post("/api/saved-documents",json={"document_id":"missing"}).status_code == 404

def test_validation_and_limited_coverage(client):
    assert client.post("/api/research",json={"description":"short"}).status_code == 422
    research = client.post("/api/research",json={"description":"My neighbour plays loud music every evening."}).json()
    result = client.post(f'/api/research/{research["id"]}/analyse',json={"facts":research["facts"]}).json()
    assert result["results"] == []
