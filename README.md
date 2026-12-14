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

`crop_yield_realistic.csv`: 60,000 synthetic farm records. The data follows realistic farming relationships, and real-world data problems were added on purpose so the cleaning step has something to fix.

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
| `Crop_Yield_EDA_Preprocessing.ipynb` | Early first version of the EDA and cleaning (kept for reference) |
| `Crop_Yield_Prediction_Proposal.docx` | Project proposal |
| `crop_yield_realistic.csv` | Raw dataset (with errors) |
| `best_crop_yield_model.pkl` | Saved best model (full pipeline: preprocessing + CatBoost) |
| `models/` | All six trained models (full pipelines), so the web app can switch between them |
| `crop_yield_model_comparison.csv` | Comparison table of the six models |
| `app.py` | Flask web app (backend) |
| `farmer_guide.py` | Kisan guide: advice for farmers in maunds per acre and 50 kg bags, in English and Urdu |
| `texts.py` | English and Urdu text sent by the server (recommendations, tips, explanations) |
| `templates/index.html`, `static/style.css` | Web app page and styling |
| `static/farmer.js` | Farmer mode (picture questions, results, guide, crop chooser) |
| `static/script.js` | Detailed view, comparison and model pages |
| `static/i18n.js` | English and Urdu text for the page |
| `screenshot.png`, `screenshot-urdu.png` | Screenshots of the web app |

## How to run

1. Install Python 3.10 or newer, then install the libraries:
   ```bash
   pip install -r requirements.txt
   ```
2. Start Jupyter and open the final project notebook:
   ```bash
   jupyter notebook
   ```
3. Run all cells. The notebook recreates `crop_yield_cleaned.csv`, `crop_yield_model_comparison.csv`, `best_crop_yield_model.pkl` and the six models in `models/`.

## Web app

A web app for predicting yield and getting advice, built with Flask. It works in **English and Urdu** and has two parts:
a simple **farmer mode** for people with little or no reading or farming experience, and a **detailed view** for experts.

![Farmer mode](screenshot.png)

![Farmer mode in Urdu](screenshot-urdu.png)

**Run it:**
```bash
pip install -r requirements.txt
python app.py
```
Then open **http://127.0.0.1:5000** in your browser.

**Farmer mode (the first screen):** made for people who may not read well or have never used an app.
- **Light, high-contrast and large:** readable in sunlight, with a font designed for low vision (Atkinson Hyperlegible) and large Nastaliq for Urdu. The top bar only has **Text size** (three sizes), **Read aloud** and the **English / اردو** switch; the expert pages are behind a small link at the bottom.
- **Every answer is a picture:** one question per screen, with big picture buttons (soil colours, rain clouds, the sun, fertilizer bags, compass arrows with big city names for each part of Pakistan). The answers so far are shown as small pictures that can be tapped to change them. Hard questions have an **I don't know** button.
- **Results as pictures:** the harvest in **maunds per acre**, drawn as sacks (each sack = 5 maunds), a happy / neutral / sad face compared with other farms, and two bars showing *now* and *what it can be*.
- **Do these things:** numbered cards with one short sentence each (for example *Give water to your crop* or *Put 1.5 bags of fertilizer in each acre*, with the bags drawn), and how many maunds each step adds, as worked out by the model.
- **Where to sell:** the big markets near the farmer for that crop (for example Lahore, Faisalabad and Gujranwala for wheat in the east; Sanghar, Hyderabad and Mirpur Khas for cotton in the south), who buys the crop, and selling tips.
- **More advice:** fold-out sections on soil, fertilizer, water, seed and sowing time, crop care and selling.
- **Crop chooser for new farmers:** all six crops with stars (how well each suits the land), the expected maunds per acre and the sowing season. Tapping a crop opens its full advice.
- **Read aloud:** reads each question, the result and each card aloud, when the phone or browser has a voice for that language. When switched on, new screens are read automatically.
- Works with a keyboard and screen readers (focus moves to each new question), and respects the "reduce motion" setting.

**Detailed view:**
- **Live prediction:** pick a crop, location, soil and weather, and the predicted yield appears and updates as you move the sliders. There is no Predict button.
- **Choose the model:** CatBoost (the best) is used by default, but any of the six models can be picked from the *Model* menu at the top.
- **A growing field:** the crop stalks in the result card grow to a height that matches the predicted yield, next to dashed lines for the country average and the yield with the recommended changes.
- Easy inputs: crop tiles, sliders for rainfall, temperature, soil pH and fertilizer (with a dashed "good zone" for the chosen crop), and chips for soil and weather. **Try a sample farm** fills in a random real farm from the dataset.
- The predicted yield with a **likely range** (± the model's typical error), compared with the average for that crop in that country
- **What if?** A curve of yield against fertilizer, with and without irrigation. Drag the dot to try an amount.
- **Recommendations:** the app tests fertilizer amounts, irrigation and soil pH with the model and suggests the changes that raise the yield most. Each change has its own switch to show what it is worth, and **Apply to my farm** puts the chosen changes into the form.
- **Why this number?** For each detail of the farm, the app puts back the value of a typical farm of the same crop and country and shows how much the prediction changes. This works the same way for all six models.
- **Compare farms:** pin up to four predictions and see them side by side
- **The model:** training vs test scores, accuracy and typical error of all six models
- A **tons/hectare ↔ kg/acre ↔ maunds/acre** switch, a **Save report** button (one-page PDF through the browser's print dialog) and a layout that also works on phones

The app uses `crop_yield_model_comparison.csv`, `crop_yield_realistic.csv`, the `models/` folder and `best_crop_yield_model.pkl`, so these must be in the same folder as `app.py`. If `models/` is missing, the app still runs with the best model only.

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
