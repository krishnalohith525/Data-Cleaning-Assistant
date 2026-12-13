const API_URL = "http://127.0.0.1:5000";

const csvFile = document.getElementById("csvFile");
const uploadBtn = document.getElementById("uploadBtn");
const fileName = document.getElementById("fileName");
const errorMessage = document.getElementById("errorMessage");
const previewSection = document.getElementById("previewSection");
const rowCount = document.getElementById("rowCount");
const columnCount = document.getElementById("columnCount");
const missingCount = document.getElementById("missingCount");
const duplicateCount = document.getElementById("duplicateCount");
const dataTable = document.getElementById("dataTable");
const cleanedTable = document.getElementById("cleanedTable");
const analyzeBtn = document.getElementById("analyzeBtn");
const resetBtn = document.getElementById("resetBtn");
const cleanBtn = document.getElementById("cleanBtn");
const downloadBtn = document.getElementById("downloadBtn");
const status = document.getElementById("status");
const cleaningResults = document.getElementById("cleaningResults");
const resultDetails = document.getElementById("resultDetails");
const removeDuplicates = document.getElementById("removeDuplicates");
const missingMethod = document.getElementById("missingMethod");
const trimText = document.getElementById("trimText");
const standardizeText = document.getElementById("standardizeText");
const convertNumeric = document.getElementById("convertNumeric");
const numericColumnSelectClean = document.getElementById(
    "numericColumnSelectClean"
);
const dateColumnSelect = document.getElementById("dateColumnSelect");
const outlierMethod = document.getElementById("outlierMethod");
const validationMin = document.getElementById("validationMin");
const validationMax = document.getElementById("validationMax");
const originalRows = document.getElementById("originalRows");
const originalMissing = document.getElementById("originalMissing");
const originalDuplicates = document.getElementById("originalDuplicates");
const originalScore = document.getElementById("originalScore");
const cleanedRows = document.getElementById("cleanedRows");
const cleanedMissing = document.getElementById("cleanedMissing");
const cleanedDuplicates = document.getElementById("cleanedDuplicates");
const cleanedScore = document.getElementById("cleanedScore");
const qualityImprovement = document.getElementById("qualityImprovement");
const downloadReportBtn = document.getElementById("downloadReportBtn");
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const cleaningControls = [
    removeDuplicates,
    missingMethod,
    trimText,
    standardizeText,
    convertNumeric,
    numericColumnSelectClean,
    dateColumnSelect,
    outlierMethod,
    validationMin,
    validationMax
];

let selectedFile = null;
let appliedCleaningOptions = null;
let latestQualityReport = null;
let missingChart = null;
let duplicateChart = null;
let qualityChart = null;
let distributionChart = null;
let numericalData = {};

function showStatus(message, type = "info") {
    status.textContent = message;
    status.className = "status-message " + type;
}

uploadBtn.addEventListener("click", () => {
    csvFile.click();
});

resetBtn.addEventListener("click", () => {
    if (!selectedFile) {
        showStatus("No dataset is currently loaded.", "warning");
        return;
    }

    if (!window.confirm("Are you sure you want to reset the current dataset and results?")) {
        return;
    }

    selectedFile = null;
    csvFile.value = "";
    fileName.textContent = "No file selected";
    errorMessage.textContent = "";
    clearDatasetResults();
    previewSection.classList.add("hidden");

    cleaningControls.forEach((control) => {
        if (control.type === "checkbox") {
            control.checked = control.defaultChecked;
        } else if (control.tagName === "SELECT") {
            control.selectedIndex = 0;
        } else {
            control.value = control.defaultValue;
        }
    });

    showStatus("Dataset reset successfully. Upload a new CSV.", "success");
});

csvFile.addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
        selectedFile = null;
        csvFile.value = "";
        fileName.textContent = "No file selected";
        clearDatasetResults();
        previewSection.classList.add("hidden");
        showStatus("Invalid file. Please upload a CSV file.", "error");
        return;
    }

    if (file.size > MAX_FILE_SIZE) {
        selectedFile = null;
        csvFile.value = "";
        fileName.textContent = "No file selected";
        clearDatasetResults();
        previewSection.classList.add("hidden");
        showStatus("File is too large. Maximum allowed size is 20 MB.", "error");
        return;
    }

    if (file.size === 0) {
        selectedFile = null;
        csvFile.value = "";
        fileName.textContent = "No file selected";
        clearDatasetResults();
        previewSection.classList.add("hidden");
        showStatus("The selected CSV file is empty.", "error");
        return;
    }

    errorMessage.textContent = "";
    clearDatasetResults();
    selectedFile = file;
    fileName.textContent = "Selected: " + file.name;
    previewSection.classList.remove("hidden");
    analyzeBtn.disabled = false;
    cleanBtn.disabled = false;
    showStatus("CSV selected. Analyze it or choose cleaning options.", "info");
});

cleaningControls.forEach((control) => {
    control.addEventListener("change", () => {
        if (appliedCleaningOptions === null) return;

        appliedCleaningOptions = null;
        latestQualityReport = null;
        cleaningResults.classList.add("hidden");
        downloadBtn.disabled = true;
        showStatus("Options changed. Apply cleaning again to refresh results.", "info");
    });
});

analyzeBtn.addEventListener("click", async () => {
    if (!selectedFile) {
        showStatus("Please select a CSV file first.", "warning");
        return;
    }

    setRequestBusy(true);
    showStatus("Analyzing dataset...", "info");

    try {
        const formData = new FormData();
        formData.append("file", selectedFile);
        const response = await fetch(`${API_URL}/api/analyze`, {
            method: "POST",
            body: formData
        });
        const result = await readJsonResponse(response, "Analysis failed.");

        rowCount.textContent = result.total_rows;
        columnCount.textContent = result.total_columns;
        missingCount.textContent = result.missing_values;
        duplicateCount.textContent = result.duplicate_rows;
        displayTable(dataTable, result.column_names, result.preview);
        populateCleaningColumns(result.column_names);
        const chartsLoaded = await loadVisualizations();
        showStatus(
            chartsLoaded
                ? "Original dataset analyzed successfully."
                : "Analysis completed, but charts could not load.",
            chartsLoaded ? "success" : "warning"
        );
    } catch (error) {
        showStatus("Error: " + error.message, "error");
    } finally {
        setRequestBusy(false);
    }
});

cleanBtn.addEventListener("click", async () => {
    if (!selectedFile) {
        showStatus("Please select a CSV file first.", "warning");
        return;
    }

    const options = getCleaningOptions();
    appliedCleaningOptions = null;
    latestQualityReport = null;
    setRequestBusy(true);
    cleaningResults.classList.add("hidden");
    showStatus("Cleaning dataset...", "info");

    try {
        const response = await fetch(`${API_URL}/api/clean-preview`, {
            method: "POST",
            body: createFormData(selectedFile, options)
        });
        const result = await readJsonResponse(response, "Cleaning failed.");
        const changes = result.changes;
        const original = result.original_quality;
        const cleaned = result.cleaned_quality;

        originalRows.textContent = original.total_rows;
        originalMissing.textContent = original.missing_values;
        originalDuplicates.textContent = original.duplicate_rows;
        originalScore.textContent = original.quality_score;

        cleanedRows.textContent = cleaned.total_rows;
        cleanedMissing.textContent = cleaned.missing_values;
        cleanedDuplicates.textContent = cleaned.duplicate_rows;
        cleanedScore.textContent = cleaned.quality_score;
        createQualityChart(
            original.quality_score,
            cleaned.quality_score
        );

        const improvement = (
            cleaned.quality_score - original.quality_score
        ).toFixed(2);
        qualityImprovement.textContent =
            `Data quality improved by ${improvement} points.`;

        latestQualityReport = {
            report_name: "Data Cleaning Quality Report",
            generated_at: new Date().toISOString(),
            original_dataset: original,
            cleaned_dataset: cleaned,
            quality_improvement: Number(improvement),
            cleaning_operations: changes,
            outlier_detection: result.outliers
        };

        displayTable(cleanedTable, result.column_names, result.preview);
        displayCleaningResults(result);
        appliedCleaningOptions = options;
        cleaningResults.classList.remove("hidden");
        showStatus("Dataset cleaned successfully. Review the preview.", "success");
    } catch (error) {
        showStatus("Error: " + error.message, "error");
    } finally {
        setRequestBusy(false);
    }
});

downloadBtn.addEventListener("click", async () => {
    if (!selectedFile || appliedCleaningOptions === null) {
        showStatus("Apply cleaning before downloading.", "warning");
        return;
    }

    setRequestBusy(true);
    showStatus("Preparing cleaned CSV...", "info");

    try {
        const response = await fetch(`${API_URL}/api/download-cleaned`, {
            method: "POST",
            body: createFormData(selectedFile, appliedCleaningOptions)
        });

        if (!response.ok) {
            const result = await readJsonResponse(response, "Download failed.");
            throw new Error(result.error || "Download failed.");
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "cleaned_dataset.csv";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        showStatus("Cleaned CSV downloaded successfully.", "success");
    } catch (error) {
        showStatus("Error: " + error.message, "error");
    } finally {
        setRequestBusy(false);
    }
});

function getCleaningOptions() {
    return {
        remove_duplicates: removeDuplicates.checked,
        missing_method: missingMethod.value,
        trim_text: trimText.checked,
        standardize_text: standardizeText.checked,
        convert_numeric: convertNumeric.checked,
        numeric_column: numericColumnSelectClean.value,
        date_column: dateColumnSelect.value,
        outlier_method: outlierMethod.value,
        validation_min: validationMin.value,
        validation_max: validationMax.value
    };
}

function createFormData(file, options) {
    const formData = new FormData();
    formData.append("file", file);
    Object.entries(options).forEach(([key, value]) => {
        formData.append(key, String(value));
    });
    return formData;
}

async function readJsonResponse(response, fallbackMessage) {
    let result;
    try {
        result = await response.json();
    } catch {
        throw new Error(fallbackMessage);
    }

    if (!response.ok) {
        throw new Error(result.error || fallbackMessage);
    }
    return result;
}

function resetOverview() {
    rowCount.textContent = "0";
    columnCount.textContent = "0";
    missingCount.textContent = "0";
    duplicateCount.textContent = "0";
}

function clearDatasetResults() {
    appliedCleaningOptions = null;
    latestQualityReport = null;
    cleaningResults.classList.add("hidden");
    resultDetails.replaceChildren();
    dataTable.replaceChildren();
    cleanedTable.replaceChildren();
    downloadBtn.disabled = true;
    analyzeBtn.disabled = true;
    cleanBtn.disabled = true;
    resetOverview();

    originalRows.textContent = "0";
    originalMissing.textContent = "0";
    originalDuplicates.textContent = "0";
    originalScore.textContent = "0";
    cleanedRows.textContent = "0";
    cleanedMissing.textContent = "0";
    cleanedDuplicates.textContent = "0";
    cleanedScore.textContent = "0";
    qualityImprovement.textContent = "Complete cleaning to see improvements.";
    populateCleaningColumns([]);

    if (missingChart) {
        missingChart.destroy();
        missingChart = null;
    }
    if (duplicateChart) {
        duplicateChart.destroy();
        duplicateChart = null;
    }
    if (qualityChart) {
        qualityChart.destroy();
        qualityChart = null;
    }
    if (distributionChart) {
        distributionChart.destroy();
        distributionChart = null;
    }

    numericalData = {};
    const numericSelect = document.getElementById("numericColumnSelect");
    numericSelect.replaceChildren();
    const numericPlaceholder = document.createElement("option");
    numericPlaceholder.value = "";
    numericPlaceholder.textContent = "Select numerical column";
    numericSelect.appendChild(numericPlaceholder);
}

function displayTable(table, headers, records) {
    table.replaceChildren();

    const tableHead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    headers.forEach((header) => {
        const cell = document.createElement("th");
        cell.textContent = header;
        headerRow.appendChild(cell);
    });
    tableHead.appendChild(headerRow);
    table.appendChild(tableHead);

    const tableBody = document.createElement("tbody");
    records.forEach((record) => {
        const row = document.createElement("tr");
        headers.forEach((header) => {
            const cell = document.createElement("td");
            const value = record[header];
            cell.textContent = value === null || value === undefined
                ? "NULL"
                : value;
            row.appendChild(cell);
        });
        tableBody.appendChild(row);
    });
    table.appendChild(tableBody);
}

function displayCleaningResults(result) {
    resultDetails.replaceChildren();

    const changes = result.changes;
    const details = [
        `Original rows: ${result.original_quality.total_rows}`,
        `Cleaned rows: ${result.cleaned_quality.total_rows}`,
        `Duplicates removed: ${changes.duplicates_removed}`,
        `Original missing values: ${changes.original_missing_values}`,
        `Remaining missing values: ${changes.remaining_missing_values}`,
        `Invalid numeric values: ${changes.invalid_numeric_values}`,
        `Invalid date values: ${changes.invalid_date_values}`,
        `Outliers detected: ${changes.outliers_detected}`,
        `Outliers capped: ${changes.outliers_capped}`,
        `Outlier rows removed: ${changes.outliers_removed}`,
        `Validation failures: ${changes.validation_failures}`,
        `Remaining duplicates: ${changes.remaining_duplicates}`
    ];

    details.forEach((message) => {
        const paragraph = document.createElement("p");
        paragraph.textContent = message;
        resultDetails.appendChild(paragraph);
    });

    const outlierHeading = document.createElement("p");
    outlierHeading.textContent = "Detected outliers (IQR):";
    resultDetails.appendChild(outlierHeading);

    const outlierEntries = Object.entries(result.outliers);
    if (outlierEntries.length === 0) {
        const paragraph = document.createElement("p");
        paragraph.textContent = "No numerical outlier results available.";
        resultDetails.appendChild(paragraph);
        return;
    }

    outlierEntries.forEach(([column, count]) => {
        const paragraph = document.createElement("p");
        paragraph.textContent = `${column}: ${count} outliers`;
        resultDetails.appendChild(paragraph);
    });
}

function setCleaningControlsDisabled(disabled) {
    cleaningControls.forEach((control) => {
        control.disabled = disabled;
    });
}

function setRequestBusy(busy) {
    csvFile.disabled = busy;
    uploadBtn.disabled = busy;
    resetBtn.disabled = busy;
    analyzeBtn.disabled = busy || selectedFile === null;
    cleanBtn.disabled = busy || selectedFile === null;
    downloadBtn.disabled = busy || appliedCleaningOptions === null;
    setCleaningControlsDisabled(busy);
}

downloadReportBtn.addEventListener("click", function() {
    if (!latestQualityReport) {
        alert("Please apply cleaning before downloading the report.");
        return;
    }

    const reportBlob = new Blob(
        [JSON.stringify(latestQualityReport, null, 4)],
        { type: "application/json" }
    );
    const reportURL = URL.createObjectURL(reportBlob);
    const link = document.createElement("a");

    link.href = reportURL;
    link.download = "data_quality_report.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(reportURL);

    showStatus("Data quality report downloaded successfully!", "success");
});

function createMissingChart(data) {
    const canvas = document.getElementById("missingChart");

    if (missingChart) {
        missingChart.destroy();
    }

    missingChart = new Chart(canvas, {
        type: "bar",
        data: {
            labels: Object.keys(data),
            datasets: [{
                label: "Missing Values",
                data: Object.values(data),
                backgroundColor: "#3b82f6",
                borderRadius: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            }
        }
    });
}

function createDuplicateChart(uniqueRows, duplicateRows) {
    const canvas = document.getElementById("duplicateChart");

    if (duplicateChart) {
        duplicateChart.destroy();
    }

    duplicateChart = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: ["Unique Rows", "Duplicate Rows"],
            datasets: [{
                data: [uniqueRows, duplicateRows],
                backgroundColor: ["#16a34a", "#ef4444"]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false
        }
    });
}

function createQualityChart(originalScore, cleanedScore) {
    const canvas = document.getElementById("qualityChart");

    if (qualityChart) {
        qualityChart.destroy();
    }

    qualityChart = new Chart(canvas, {
        type: "bar",
        data: {
            labels: ["Original Dataset", "Cleaned Dataset"],
            datasets: [{
                label: "Quality Score",
                data: [originalScore, cleanedScore],
                backgroundColor: ["#64748b", "#16a34a"],
                borderRadius: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100
                }
            }
        }
    });
}

function createDistributionChart(columnName) {
    const data = numericalData[columnName];
    if (!data) return;

    const canvas = document.getElementById("distributionChart");

    if (distributionChart) {
        distributionChart.destroy();
    }

    distributionChart = new Chart(canvas, {
        type: "bar",
        data: {
            labels: data.labels,
            datasets: [{
                label: `${columnName} Distribution`,
                data: data.counts,
                backgroundColor: "#8b5cf6",
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            }
        }
    });
}

function populateNumericColumns(data) {
    numericalData = data;

    const select = document.getElementById("numericColumnSelect");
    select.replaceChildren();

    const columns = Object.keys(data);
    if (columns.length === 0) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "No numerical columns found";
        select.appendChild(option);

        if (distributionChart) {
            distributionChart.destroy();
            distributionChart = null;
        }
        return;
    }

    columns.forEach((column) => {
        const option = document.createElement("option");
        option.value = column;
        option.textContent = column;
        select.appendChild(option);
    });

    createDistributionChart(columns[0]);
}

document.getElementById("numericColumnSelect")
    .addEventListener("change", function() {
        if (this.value) {
            createDistributionChart(this.value);
        }
    });

async function loadVisualizations() {
    if (!selectedFile) return false;

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
        const response = await fetch(`${API_URL}/api/visualization`, {
            method: "POST",
            body: formData
        });
        const result = await readJsonResponse(
            response,
            "Chart loading failed."
        );

        createMissingChart(result.missing_by_column);
        createDuplicateChart(result.unique_rows, result.duplicate_rows);
        populateNumericColumns(result.numeric_distributions);
        return true;
    } catch (error) {
        console.error("Visualization error:", error);
        return false;
    }
}

function populateCleaningColumns(columns) {
    numericColumnSelectClean.replaceChildren();
    dateColumnSelect.replaceChildren();

    const numericDefault = document.createElement("option");
    numericDefault.value = "";
    numericDefault.textContent = "Select column";
    numericColumnSelectClean.appendChild(numericDefault);

    const dateDefault = document.createElement("option");
    dateDefault.value = "";
    dateDefault.textContent = "Do not convert dates";
    dateColumnSelect.appendChild(dateDefault);

    columns.forEach((column) => {
        const numericOption = document.createElement("option");
        numericOption.value = column;
        numericOption.textContent = column;
        numericColumnSelectClean.appendChild(numericOption);

        const dateOption = document.createElement("option");
        dateOption.value = column;
        dateOption.textContent = column;
        dateColumnSelect.appendChild(dateOption);
    });
}
