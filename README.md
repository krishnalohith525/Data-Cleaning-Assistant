# Data Cleaning Assistant

A Chrome extension with a Python Flask backend that helps users inspect, clean, validate, and visualize CSV datasets through a simple interface.

## Overview

Data Cleaning Assistant is designed to make common CSV data-preparation tasks easier. Upload a CSV file, review its data quality, apply selected cleaning operations, inspect the results, and download the cleaned dataset.

## Features

- Upload and preview CSV files.
- Analyze dataset quality, including missing values and duplicate rows.
- Apply common cleaning operations, such as:
  - Removing duplicate rows
  - Handling missing values
  - Trimming extra whitespace
  - Standardizing text values
  - Converting columns to numeric or date types
- Detect and handle numeric outliers where supported by the selected options.
- Validate numeric values against custom minimum and maximum limits.
- Compare data quality before and after cleaning.
- View data-quality summaries and visualizations.
- Preview and download the cleaned CSV.
- Export a data-quality report in JSON format, where supported by the application.

> Note: Available operations depend on the options implemented in the current version of the project.

## Technology Stack

**Frontend**
- HTML
- CSS
- JavaScript
- Chrome Extension Manifest V3
- Chart.js

**Backend**
- Python
- Flask
- Flask-CORS
- Pandas
- NumPy

**Testing and Development**
- Pytest
- Visual Studio Code
- Google Chrome

## Project Structure

```text
Data-Cleaning-Assistant/
├── backend/
│   ├── app.py
│   └── requirements.txt
├── extension/
│   ├── manifest.json
│   ├── popup.html
│   ├── popup.js
│   ├── style.css
│   └── chart.umd.js
├── tests/
│   ├── test_app.py
│   └── TEST_REPORT.md
├── screenshots/
├── dirty_sales.csv
├── advanced_test.csv
├── .gitignore
└── README.md
```

The structure above reflects the project layout used during development. If your local folder contains additional or differently named files, update this section before publishing.

## Requirements

- Python 3.10 or later recommended
- Google Chrome
- Visual Studio Code (optional, for editing the project)

## Setup and Run

### 1. Clone the repository

Replace the URL below with your GitHub repository URL.

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd Data-Cleaning-Assistant
```

### 2. Create and activate a virtual environment

**Windows PowerShell:**

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

### 3. Install backend dependencies

```bash
pip install -r backend/requirements.txt
```

### 4. Start the backend

From the project root:

```bash
python backend/app.py
```

Keep the backend terminal running while using the extension. If your `app.py` uses a different startup command or port, follow the settings in that file.

### 5. Load the Chrome extension

1. Open Google Chrome.
2. Visit `chrome://extensions`.
3. Turn on **Developer mode**.
4. Select **Load unpacked**.
5. Choose the project's `extension` folder.
6. Open the extension from the Chrome toolbar.

## Run Tests

If the test suite is present and configured:

```bash
python -m pytest tests/test_app.py -v
```

Check the test output to confirm which tests pass. Do not describe the test suite as passing unless it has completed successfully.

## Example Datasets

The repository may include CSV files such as:

- `dirty_sales.csv`
- `advanced_test.csv`

Use these files to try the data profiling and cleaning workflows. Keep original copies of important datasets before testing cleaning operations.

## Screenshots

Add screenshots of the working extension to the `screenshots/` folder. Useful screenshots include:

- Main extension interface
- CSV upload and data preview
- Data-quality analysis
- Cleaning options and results
- Before-and-after comparison
- Charts and report
- Cleaned CSV download

You can link to an image in this folder like this:

```markdown
![Data Cleaning Assistant screenshot](screenshots/your-screenshot-name.png)
```

## Future Improvements

- Support larger CSV files and improve processing performance.
- Add more configurable cleaning and validation rules.
- Expand automated tests for edge cases and larger datasets.
- Improve usability and accessibility.
- Add support for additional file formats.

## Author

Add your name, GitHub profile, and contact details here before publishing.

## License

No license has been specified yet. Add a license file if you want to define how others may use, modify, and distribute this project.
