import io

import pytest

from backend.app import app


SAMPLE_CSV = """Order_ID,Customer,City,Sales
101,Rahul,Hyderabad,50000
102,Priya,,20000
103,Rahul,Hyderabad,50000
104,Amit,Mumbai,105
105,John,Delhi,900000
"""


@pytest.fixture
def client():
    original_testing = app.config["TESTING"]
    app.config["TESTING"] = True
    with app.test_client() as test_client:
        yield test_client
    app.config["TESTING"] = original_testing


def upload_data(client, endpoint, filename="test.csv", content=SAMPLE_CSV, **options):
    data = dict(options)
    data["file"] = (io.BytesIO(content.encode("utf-8")), filename)
    return client.post(endpoint, data=data, content_type="multipart/form-data")


def test_health_endpoint(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.get_json() == {
        "status": "healthy",
        "application": "Data Cleaning Assistant",
        "backend": "Flask",
        "data_processor": "Pandas",
    }


def test_csv_analysis(client):
    response = upload_data(client, "/api/analyze")
    result = response.get_json()

    assert response.status_code == 200
    assert result["total_rows"] == 5
    assert result["total_columns"] == 4
    assert result["missing_values"] == 1
    assert result["duplicate_rows"] == 1
    assert result["column_names"] == ["Order_ID", "Customer", "City", "Sales"]


def test_invalid_file(client):
    response = upload_data(
        client,
        "/api/analyze",
        filename="not-a-csv.txt",
        content="not a CSV file",
    )

    assert response.status_code == 400
    assert response.get_json()["error"] == "Only CSV files are allowed."


def test_clean_preview(client):
    response = upload_data(
        client,
        "/api/clean-preview",
        remove_duplicates="true",
        missing_method="drop_rows",
    )
    result = response.get_json()

    assert response.status_code == 200
    assert result["status"] == "success"
    assert result["original_quality"]["total_rows"] == 5
    assert result["original_quality"]["missing_values"] == 1
    assert result["original_quality"]["duplicate_rows"] == 1
    assert result["cleaned_quality"]["total_rows"] == 3
    assert result["changes"]["duplicates_removed"] == 1
    assert result["changes"]["remaining_missing_values"] == 0


def test_visualization_endpoint(client):
    response = upload_data(client, "/api/visualization")
    result = response.get_json()

    assert response.status_code == 200
    assert result["missing_by_column"]["City"] == 1
    assert result["duplicate_rows"] == 1
    assert result["unique_rows"] == 4
    assert sum(result["numeric_distributions"]["Sales"]["counts"]) == 5


def test_cleaned_csv_download(client):
    response = upload_data(
        client,
        "/api/download-cleaned",
        remove_duplicates="true",
        missing_method="drop_rows",
    )

    assert response.status_code == 200
    assert response.mimetype == "text/csv"
    assert "attachment; filename=cleaned_dataset.csv" in response.headers[
        "Content-Disposition"
    ]

    rows = response.get_data(as_text=True).strip().splitlines()
    assert len(rows) == 4
    assert rows[0] == "Order_ID,Customer,City,Sales"


def test_empty_csv_rejected(client):
    response = upload_data(
        client,
        "/api/analyze",
        content="",
    )

    assert response.status_code == 400
    assert response.get_json()["error"] == "The CSV file is empty."
