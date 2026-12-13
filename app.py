import json

import numpy as np
import pandas as pd
from flask import Flask, Response, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 20 * 1024 * 1024
CORS(app)


def read_uploaded_csv():
    uploaded_file = request.files.get("file")
    if uploaded_file is None:
        raise ValueError("No CSV file uploaded.")
    if not uploaded_file.filename:
        raise ValueError("Please select a CSV file.")
    if not uploaded_file.filename.lower().endswith(".csv"):
        raise ValueError("Only CSV files are allowed.")

    try:
        dataframe = pd.read_csv(uploaded_file.stream, encoding="utf-8-sig")
    except pd.errors.EmptyDataError as error:
        raise ValueError("The CSV file is empty.") from error
    except pd.errors.ParserError as error:
        raise ValueError("The CSV file could not be parsed.") from error
    except UnicodeDecodeError as error:
        raise ValueError("The CSV file must use UTF-8 encoding.") from error

    if dataframe.empty or dataframe.shape[1] == 0:
        raise ValueError("The CSV file contains no data rows.")
    return dataframe


def get_cleaning_options():
    missing_method = request.form.get("missing_method", "none")
    if missing_method not in {"none", "drop_rows", "mean", "median", "mode"}:
        raise ValueError("Unsupported missing-value handling method.")

    return {
        "remove_duplicates": request.form.get("remove_duplicates") == "true",
        "missing_method": missing_method,
        "trim_text": request.form.get("trim_text") == "true",
        "standardize_text": request.form.get("standardize_text") == "true",
        "convert_numeric": request.form.get("convert_numeric") == "true",
        "date_column": request.form.get("date_column", ""),
        "numeric_column": request.form.get("numeric_column", ""),
        "outlier_method": request.form.get("outlier_method", "none"),
        "validation_min": request.form.get("validation_min", ""),
        "validation_max": request.form.get("validation_max", ""),
    }


def count_outliers(dataframe):
    outliers = {}
    numeric_columns = dataframe.select_dtypes(include="number").columns
    for column in numeric_columns:
        values = dataframe[column].dropna()
        if values.empty:
            outliers[str(column)] = 0
            continue

        first_quartile = values.quantile(0.25)
        third_quartile = values.quantile(0.75)
        interquartile_range = third_quartile - first_quartile
        lower_bound = first_quartile - 1.5 * interquartile_range
        upper_bound = third_quartile + 1.5 * interquartile_range
        outliers[str(column)] = int(
            ((values < lower_bound) | (values > upper_bound)).sum()
        )
    return outliers


def duplicate_subset(dataframe):
    comparable_columns = [
        column
        for column in dataframe.columns
        if str(column).strip().lower() != "id"
        and not str(column).strip().lower().endswith("_id")
    ]
    return comparable_columns or list(dataframe.columns)


def get_quality_summary(df):
    total_rows = len(df)
    total_columns = len(df.columns)
    total_cells = total_rows * total_columns
    missing_values = int(df.isna().sum().sum())
    duplicate_rows = int(
        df.duplicated(subset=duplicate_subset(df)).sum()
    )
    missing_percentage = (
        (missing_values / total_cells) * 100
        if total_cells > 0 else 0
    )
    duplicate_percentage = (
        (duplicate_rows / total_rows) * 100
        if total_rows > 0 else 0
    )
    quality_score = max(
        0,
        round(100 - missing_percentage - duplicate_percentage, 2)
    )
    return {
        "total_rows": total_rows,
        "total_columns": total_columns,
        "missing_values": missing_values,
        "duplicate_rows": duplicate_rows,
        "missing_percentage": round(missing_percentage, 2),
        "duplicate_percentage": round(duplicate_percentage, 2),
        "quality_score": quality_score
    }


def clean_dataframe(dataframe, options):
    cleaned = dataframe.copy()
    original_rows = len(cleaned)
    original_missing = int(cleaned.isna().sum().sum())
    original_duplicates = int(
        cleaned.duplicated(subset=duplicate_subset(cleaned)).sum()
    )
    changes = {
        "duplicates_removed": 0,
        "invalid_numeric_values": 0,
        "invalid_date_values": 0,
        "outliers_detected": 0,
        "outliers_removed": 0,
        "outliers_capped": 0,
        "validation_failures": 0,
        "original_missing_values": original_missing,
    }

    text_columns = cleaned.select_dtypes(
        include=["object", "string"]
    ).columns
    for column in text_columns:
        if options.get("trim_text", False):
            cleaned[column] = cleaned[column].map(
                lambda value: value.strip() if isinstance(value, str) else value
            )
        if options.get("standardize_text", False):
            cleaned[column] = cleaned[column].map(
                lambda value: value.title() if isinstance(value, str) else value
            )

    numeric_column = options.get("numeric_column", "").strip()
    if numeric_column and numeric_column not in cleaned.columns:
        raise ValueError("The selected numeric column does not exist.")
    if options.get("convert_numeric", False):
        if not numeric_column:
            raise ValueError("Select a column to convert to numeric.")
        original_values = cleaned[numeric_column]
        numeric_values = pd.to_numeric(original_values, errors="coerce")
        nonempty_values = original_values.notna()
        if pd.api.types.is_string_dtype(original_values.dtype):
            nonempty_values &= original_values.astype("string").str.strip().ne("")
        changes["invalid_numeric_values"] = int(
            (nonempty_values & numeric_values.isna()).sum()
        )
        cleaned[numeric_column] = numeric_values

    date_column = options.get("date_column", "").strip()
    if date_column:
        if date_column not in cleaned.columns:
            raise ValueError("The selected date column does not exist.")
        original_values = cleaned[date_column]
        date_values = pd.to_datetime(original_values, errors="coerce")
        nonempty_values = original_values.notna()
        if pd.api.types.is_string_dtype(original_values.dtype):
            nonempty_values &= original_values.astype("string").str.strip().ne("")
        changes["invalid_date_values"] = int(
            (nonempty_values & date_values.isna()).sum()
        )
        cleaned[date_column] = date_values

    if options.get("remove_duplicates", False):
        subset = duplicate_subset(cleaned)
        before = len(cleaned)
        cleaned = cleaned.drop_duplicates(subset=subset)
        changes["duplicates_removed"] = int(before - len(cleaned))

    missing_method = options.get("missing_method", "none")
    if missing_method == "drop_rows":
        cleaned = cleaned.dropna()
    elif missing_method in {"mean", "median"}:
        numeric_columns = cleaned.select_dtypes(include="number").columns
        for column in numeric_columns:
            fill_value = getattr(cleaned[column], missing_method)()
            if pd.notna(fill_value):
                cleaned[column] = cleaned[column].fillna(fill_value)
    elif missing_method == "mode":
        for column in cleaned.columns:
            modes = cleaned[column].mode(dropna=True)
            if not modes.empty:
                cleaned[column] = cleaned[column].fillna(modes.iloc[0])

    outlier_method = options.get("outlier_method", "none")
    if outlier_method not in {"none", "cap", "remove_rows"}:
        raise ValueError("Unsupported outlier handling method.")

    outliers = count_outliers(cleaned)
    outlier_columns = (
        [numeric_column]
        if numeric_column and pd.api.types.is_numeric_dtype(cleaned[numeric_column])
        else list(cleaned.select_dtypes(include="number").columns)
    )
    rows_to_remove = pd.Series(False, index=cleaned.index)
    for column in outlier_columns:
        values = cleaned[column]
        non_missing_values = values.dropna()
        if non_missing_values.empty:
            continue

        first_quartile = non_missing_values.quantile(0.25)
        third_quartile = non_missing_values.quantile(0.75)
        interquartile_range = third_quartile - first_quartile
        lower_bound = first_quartile - 1.5 * interquartile_range
        upper_bound = third_quartile + 1.5 * interquartile_range
        outlier_mask = values.notna() & (
            (values < lower_bound) | (values > upper_bound)
        )
        outlier_count = int(outlier_mask.sum())
        changes["outliers_detected"] += outlier_count

        if outlier_method == "cap" and outlier_count:
            cleaned.loc[outlier_mask, column] = values.loc[outlier_mask].clip(
                lower=lower_bound,
                upper=upper_bound,
            )
            changes["outliers_capped"] += outlier_count
        elif outlier_method == "remove_rows":
            rows_to_remove |= outlier_mask

    if outlier_method == "remove_rows":
        changes["outliers_removed"] = int(rows_to_remove.sum())
        cleaned = cleaned.loc[~rows_to_remove].copy()

    validation_min = options.get("validation_min", "").strip()
    validation_max = options.get("validation_max", "").strip()
    if validation_min or validation_max:
        if not numeric_column:
            raise ValueError("Select a numeric column for range validation.")

        try:
            minimum = float(validation_min) if validation_min else None
            maximum = float(validation_max) if validation_max else None
        except ValueError as error:
            raise ValueError("Validation limits must be numeric.") from error

        if (
            (minimum is not None and not np.isfinite(minimum))
            or (maximum is not None and not np.isfinite(maximum))
        ):
            raise ValueError("Validation limits must be finite numbers.")
        if minimum is not None and maximum is not None and minimum > maximum:
            raise ValueError("Minimum validation value cannot exceed maximum.")

        values = cleaned[numeric_column]
        numeric_values = pd.to_numeric(values, errors="coerce")
        nonempty_values = values.notna()
        if pd.api.types.is_string_dtype(values.dtype):
            nonempty_values &= values.astype("string").str.strip().ne("")
        failures = numeric_values.isna() & nonempty_values
        if minimum is not None:
            failures |= numeric_values < minimum
        if maximum is not None:
            failures |= numeric_values > maximum
        changes["validation_failures"] = int(failures.sum())

    changes["remaining_missing_values"] = int(cleaned.isna().sum().sum())
    changes["remaining_duplicates"] = int(
        cleaned.duplicated(subset=duplicate_subset(cleaned)).sum()
    )
    return cleaned, {
        "original_rows": int(original_rows),
        "cleaned_rows": int(len(cleaned)),
        "original_duplicates": original_duplicates,
        "changes": changes,
        "outliers": outliers,
    }


def dataframe_preview(dataframe):
    return json.loads(dataframe.head(5).to_json(orient="records"))


@app.get("/api/health")
def health():
    return jsonify(
        {
            "status": "healthy",
            "application": "Data Cleaning Assistant",
            "backend": "Flask",
            "data_processor": "Pandas",
        }
    )


@app.post("/api/visualization")
def visualization():
    try:
        df = read_uploaded_csv()
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    missing_by_column = {
        str(column): int(count)
        for column, count in df.isna().sum().items()
    }
    duplicate_rows = int(
        df.duplicated(subset=duplicate_subset(df)).sum()
    )
    unique_rows = int(len(df) - duplicate_rows)

    numeric_distributions = {}
    numeric_columns = df.select_dtypes(include=[np.number]).columns
    for column in numeric_columns:
        values = df[column].dropna()
        if values.empty:
            continue

        counts, edges = np.histogram(
            values,
            bins=min(10, max(1, len(values)))
        )
        numeric_distributions[str(column)] = {
            "labels": [
                f"{edges[index]:g} - {edges[index + 1]:g}"
                for index in range(len(counts))
            ],
            "counts": [int(count) for count in counts],
        }

    return jsonify(
        {
            "missing_by_column": missing_by_column,
            "duplicate_rows": duplicate_rows,
            "unique_rows": unique_rows,
            "numeric_distributions": numeric_distributions,
        }
    )


@app.errorhandler(413)
def request_too_large(_error):
    return jsonify({"error": "CSV files must be smaller than 20 MB."}), 413


@app.errorhandler(404)
def page_not_found(_error):
    return jsonify(
        {
            "status": "error",
            "error": "Requested API endpoint was not found.",
        }
    ), 404


@app.errorhandler(500)
def internal_server_error(_error):
    app.logger.exception("Internal server error")
    return jsonify(
        {
            "status": "error",
            "error": "An internal server error occurred. Please try again.",
        }
    ), 500


@app.post("/api/analyze")
def analyze():
    try:
        dataframe = read_uploaded_csv()
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    return jsonify(
        {
            "total_rows": int(len(dataframe)),
            "total_columns": int(len(dataframe.columns)),
            "missing_values": int(dataframe.isna().sum().sum()),
            "duplicate_rows": int(
                dataframe.duplicated(subset=duplicate_subset(dataframe)).sum()
            ),
            "column_names": [str(column) for column in dataframe.columns],
            "preview": dataframe_preview(dataframe),
        }
    )


@app.post("/api/clean-preview")
def clean_preview():
    try:
        df = read_uploaded_csv()
        options = get_cleaning_options()
        cleaned, results = clean_dataframe(df, options)
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    original_quality = get_quality_summary(df)
    cleaned_quality = get_quality_summary(cleaned)
    preview = json.loads(cleaned.head(10).to_json(orient="records"))
    return jsonify(
        {
            "status": "success",
            "original_quality": original_quality,
            "cleaned_quality": cleaned_quality,
            **results,
            "column_names": [str(column) for column in cleaned.columns],
            "preview": preview,
        }
    )


@app.post("/api/download-cleaned")
def download_cleaned():
    try:
        dataframe = read_uploaded_csv()
        options = get_cleaning_options()
        cleaned, _ = clean_dataframe(dataframe, options)
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    return Response(
        cleaned.to_csv(index=False),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=cleaned_dataset.csv"},
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000)