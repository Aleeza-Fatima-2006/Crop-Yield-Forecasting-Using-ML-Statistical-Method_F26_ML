# Crop Yield Prediction

A machine learning project that predicts **crop yield (tons per hectare)** from farm details such as country, crop, soil, rainfall, temperature, fertilizer and irrigation.

The project covers the full workflow: exploring messy real-world-style data, cleaning it, training six regression models, comparing them, and using the best model to predict yield for new farms.

## Results

| Model | Train R² | Test R² (accuracy) | Fit |
|---|---|---|---|
| **CatBoost (best)** | 0.902 | **89.2%** | Good fit |
| XGBoost | 0.902 | 88.2% | Good fit |
| Gradient Boosting | 0.887 | 87.3% | Good fit |
| Random Forest | 0.874 | 82.7% | Good fit |
| Decision Tree | 0.777 | 74.3% | Underfitting |
| Linear Regression | 0.658 | 65.9% | Underfitting |

- Accuracy is the **R² score × 100** on the 20% test data.
- Training and testing scores are close, so the best models are not overfitting.
- 5-fold cross-validation of CatBoost: **R² = 0.890 ± 0.002**.
- The best model's average error (MAE) is about **0.69 tons per hectare**.

The ensemble models do much better than Linear Regression because yield does not change in a straight line: each crop has an ideal rainfall and temperature, and extra fertilizer helps less and less.

## Dataset

`crop_yield_realistic.csv`: 60,000 synthetic farm records made by `generate_dataset.py`. The data follows realistic farming relationships, and real-world data problems were added on purpose so the cleaning step has something to fix.

| Column | Description |
|---|---|
| Country, Region | Location of the farm (12 countries) |
| Soil_Type, Soil_pH | Soil properties |
| Crop | Wheat, Maize, Rice, Soybean, Cotton or Barley |
| Year | 2000–2023 |
| Rainfall_mm, Temperature_Celsius, Weather_Condition | Growing-season weather |
| Fertilizer_Used, Fertilizer_kg_per_ha | Fertilizer use and amount |
| Irrigation_Used | Whether the farm is irrigated |
| Days_to_Harvest | Length of the growing season |
| Prev_5yr_Avg_Yield | The farm's average yield over the previous 5 years |
| **Yield_tons_per_hectare** | **Target: the value to predict** |

**Data problems that are cleaned in the notebooks:** duplicate rows, missing values, inconsistent spelling and capitalisation (`wheat`, ` WHEAT `), different names for the same thing (`Corn` / `Maize`, `United States` / `USA`), mixed yes/no values (`True`, `Yes`, `Y`, `1`), text in numeric columns (`N/A`, `unknown`), and impossible values (negative rainfall, 99.9 °C, negative yield).

## Project files

| File | Contents |
|---|---|
| `Crop_Yield_Simple_EDA_Preprocessing and Model Training.ipynb` | Data checks, cleaning, EDA charts, and training/testing of the six models |
| `Crop_Yield_Simple_EDA_Preprocessing_Model Training and Model Comparison.ipynb` | **Final project:** everything above plus model comparison, best-model selection, cross-validation, feature importance and yield prediction |
| `crop_yield_realistic.csv` | Raw dataset (with errors) |
| `generate_dataset.py` | Script that created the dataset |
| `best_crop_yield_model.pkl` | Saved best model (full pipeline: preprocessing + CatBoost) |
| `crop_yield_model_comparison.csv` | Comparison table of the six models |
| `app.py` | Flask web app (backend) |
| `templates/index.html`, `static/style.css`, `static/script.js` | Web app page, styling and behaviour |
| `static/backdrops/` | Soft field illustrations shown behind the dashboard for each crop |
| `screenshot.png` | Screenshot of the web app |

## How to run

1. Install Python 3.10 or newer, then install the libraries:
   ```bash
   pip install -r requirements.txt
   ```
2. Start Jupyter and open the final project notebook:
   ```bash
   jupyter notebook
   ```
3. Run all cells. The notebook recreates `crop_yield_cleaned.csv`, `crop_yield_model_comparison.csv` and `best_crop_yield_model.pkl`.

To create the dataset again from scratch: `python generate_dataset.py crop_yield_realistic.csv`

## Web app

A simple web dashboard for predicting yield, built with Flask.

![Crop Yield Predictor web app](screenshot.png)

**Run it:**
```bash
pip install -r requirements.txt
python app.py
```
Then open **http://127.0.0.1:5000** in your browser.

**What it does:**
- A guided form with a short explanation under the harder fields, a progress bar ("8 of 13 details filled") and an optional **Try a sample farm** button that fills in a random real farm from the dataset
- The predicted yield with a **likely range** (based on the model's typical error), compared with the average for that crop in that country
- **Recommendations:** the app tests different fertilizer amounts, irrigation and soil pH with the model and suggests the changes that raise the yield most, with the predicted yield if they are followed. One click applies them to the form.
- Simple climate tips when rainfall or temperature don't suit the crop
- A *what if* chart: yield at different fertilizer amounts, with and without irrigation
- A **tons/hectare ↔ kg/acre** switch for all results
- **Save report as PDF**: a clean one-page report of the farm, prediction and advice
- *About the model*: accuracy, typical error and a comparison of all six models
- A soft illustrated field of the chosen crop along the bottom of the page

The app uses `best_crop_yield_model.pkl`, `crop_yield_model_comparison.csv` and `crop_yield_realistic.csv`, so these files must be in the same folder as `app.py`.

## Predicting yield with the saved model

The saved model includes all preprocessing, so it takes the raw farm details directly:

```python
import joblib
import pandas as pd

model = joblib.load('best_crop_yield_model.pkl')

farm = {
    'Country': 'India', 'Region': 'North', 'Soil_Type': 'Loam', 'Soil_pH': 6.8,
    'Crop': 'Wheat', 'Year': 2023, 'Rainfall_mm': 450, 'Temperature_Celsius': 18,
    'Fertilizer_Used': 'Yes', 'Fertilizer_kg_per_ha': 120, 'Irrigation_Used': 'Yes',
    'Weather_Condition': 'Sunny', 'Days_to_Harvest': 140, 'Prev_5yr_Avg_Yield': 3.5
}

prediction = model.predict(pd.DataFrame([farm]))[0]
print(f"Predicted yield: {prediction:.2f} tons per hectare")
```

> The `.pkl` file should be loaded with the same scikit-learn version it was saved with. If loading fails, run the final notebook again to create a new model file.

## Tech stack

Python, pandas, NumPy, Matplotlib, scikit-learn, XGBoost, CatBoost, Jupyter, Flask, HTML/CSS/JavaScript

Tested with Python 3, pandas 3.1, scikit-learn 1.9, XGBoost 3.4 and CatBoost 1.2.
