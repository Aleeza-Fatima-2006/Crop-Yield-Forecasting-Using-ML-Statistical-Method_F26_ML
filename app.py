"""Crop Yield Predictor - web app.

Run:  python app.py   then open http://127.0.0.1:5000
"""
from datetime import date

import joblib
import numpy as np
import pandas as pd
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

model = joblib.load('best_crop_yield_model.pkl')
comparison = pd.read_csv('crop_yield_model_comparison.csv')

# Dropdown choices (the same categories the model was trained on)
OPTIONS = {
    'Country': ['Argentina', 'Australia', 'Brazil', 'China', 'Egypt', 'France',
                'India', 'Nigeria', 'Pakistan', 'Turkey', 'USA', 'Ukraine'],
    'Region': ['North', 'South', 'East', 'West'],
    'Crop': ['Barley', 'Cotton', 'Maize', 'Rice', 'Soybean', 'Wheat'],
    'Soil_Type': ['Loam', 'Clay', 'Silt', 'Sandy', 'Peaty', 'Chalky'],
    'Weather_Condition': ['Sunny', 'Cloudy', 'Rainy'],
}

# Allowed ranges for numeric inputs (same idea as the cleaning step in the notebook)
RANGES = {
    'Soil_pH': (3.5, 10),
    'Year': (2000, 2030),
    'Rainfall_mm': (0, 5000),
    'Temperature_Celsius': (-5, 50),
    'Fertilizer_kg_per_ha': (0, 600),
    'Days_to_Harvest': (50, 250),
    'Prev_5yr_Avg_Yield': (0, 25),
}

# Ranges used to clean the dataset: exactly the same as `valid_ranges` in the notebook.
# (The form above also accepts future years so a farmer can predict the coming season.)
CLEAN_RANGES = dict(RANGES, Year=(2000, 2025))

LABELS = {
    'Country': 'country', 'Region': 'region', 'Crop': 'crop', 'Soil_Type': 'soil type',
    'Weather_Condition': 'weather condition', 'Soil_pH': 'soil pH', 'Year': 'year',
    'Rainfall_mm': 'rainfall', 'Temperature_Celsius': 'temperature',
    'Fertilizer_kg_per_ha': 'fertilizer amount', 'Days_to_Harvest': 'days to harvest',
    'Prev_5yr_Avg_Yield': 'previous 5-year yield',
}

# Growing conditions each crop prefers (general agronomy guide, used for tips)
CROP_NEEDS = {
    'Wheat':   {'water': 500,  'temp': 17},
    'Maize':   {'water': 650,  'temp': 24},
    'Rice':    {'water': 1200, 'temp': 27},
    'Soybean': {'water': 600,  'temp': 24},
    'Cotton':  {'water': 750,  'temp': 27},
    'Barley':  {'water': 450,  'temp': 15},
}


FEATURES = ['Country', 'Region', 'Soil_Type', 'Soil_pH', 'Crop', 'Year', 'Rainfall_mm',
            'Temperature_Celsius', 'Fertilizer_Used', 'Fertilizer_kg_per_ha', 'Irrigation_Used',
            'Weather_Condition', 'Days_to_Harvest', 'Prev_5yr_Avg_Yield']


def load_clean_data():
    """The raw dataset with the same basic cleaning as the notebook (used for averages and sample farms)."""
    df = pd.read_csv('crop_yield_realistic.csv')
    global TOTAL_RECORDS
    TOTAL_RECORDS = len(df)
    df = df.drop_duplicates()

    for col in ['Country', 'Region', 'Soil_Type', 'Crop', 'Weather_Condition']:
        df[col] = df[col].str.strip().str.title()
    df['Country'] = df['Country'].replace({'Usa': 'USA', 'United States': 'USA', 'U.S.A': 'USA'})
    df['Crop'] = df['Crop'].replace({'Corn': 'Maize', 'Paddy': 'Rice', 'Soya': 'Soybean'})
    df['Soil_Type'] = df['Soil_Type'].replace({'Loamy': 'Loam'})

    yes_no = {'True': 'Yes', 'Yes': 'Yes', 'Y': 'Yes', '1': 'Yes',
              'False': 'No', 'No': 'No', 'N': 'No', '0': 'No'}
    for col in ['Fertilizer_Used', 'Irrigation_Used']:
        df[col] = df[col].astype(str).str.strip().str.title().map(yes_no)

    for col in list(CLEAN_RANGES) + ['Yield_tons_per_hectare']:
        df[col] = pd.to_numeric(df[col], errors='coerce')
    for col, (low, high) in CLEAN_RANGES.items():
        df.loc[~df[col].between(low, high), col] = np.nan

    # If no fertilizer was used, the amount is 0 (same as the notebook)
    no_fertilizer = (df['Fertilizer_Used'] == 'No') & df['Fertilizer_kg_per_ha'].isna()
    df.loc[no_fertilizer, 'Fertilizer_kg_per_ha'] = 0

    return df[df['Yield_tons_per_hectare'].between(0.01, 25)]


data = load_clean_data()
groups = data.groupby(['Crop', 'Country'])
crop_country_avg = groups['Yield_tons_per_hectare'].mean().round(2)
crop_country_prev = groups['Prev_5yr_Avg_Yield'].median().round(2)
crop_yield_range = data.groupby('Crop')['Yield_tons_per_hectare'].quantile([0.05, 0.95]).unstack().round(2)

# Complete rows only, so a "sample farm" always fills every field
sample_farms = data.dropna(subset=FEATURES)[FEATURES]

# Error of the best model on the test data (for the "likely range")
best_rmse = float(comparison.iloc[0]['RMSE'])
best_mae = float(comparison.iloc[0]['MAE'])

ACRES_PER_HECTARE = 2.471


def predict_many(farms):
    """Predict yield for a list of farms in one go."""
    predictions = model.predict(pd.DataFrame(farms))
    return [round(max(float(p), 0), 2) for p in predictions]


def with_fertilizer(farm, amount):
    return dict(farm, Fertilizer_kg_per_ha=float(amount),
                Fertilizer_Used='Yes' if amount > 0 else 'No')


def read_farm(data):
    """Check the form values and return (farm, errors)."""
    farm, errors = {}, []

    for col, choices in OPTIONS.items():
        value = data.get(col)
        if value not in choices:
            errors.append(f'Please select the {LABELS[col]}.')
        farm[col] = value

    for col, label in [('Fertilizer_Used', 'Fertilizer used'), ('Irrigation_Used', 'Irrigation used')]:
        value = data.get(col)
        if value not in ('Yes', 'No'):
            errors.append(f'Please choose Yes or No for "{label}".')
        farm[col] = value

    if farm.get('Fertilizer_Used') == 'No':
        data['Fertilizer_kg_per_ha'] = 0

    for col, (low, high) in RANGES.items():
        raw = data.get(col)
        if col == 'Prev_5yr_Avg_Yield' and raw in (None, ''):
            farm[col] = None          # optional: filled in below
            continue
        try:
            value = float(raw)
        except (TypeError, ValueError):
            errors.append(f'Please enter the {LABELS[col]}.')
            continue
        if not low <= value <= high:
            errors.append(f'{LABELS[col][0].upper() + LABELS[col][1:]} must be between {low:g} and {high:g}.')
        farm[col] = value

    # Previous yield is optional: use the typical value for this crop and country
    if not errors and farm['Prev_5yr_Avg_Yield'] is None:
        farm['Prev_5yr_Avg_Yield'] = float(crop_country_prev.get((farm['Crop'], farm['Country']), np.nan))

    return farm, errors


def recommend(farm, current_yield):
    """Try the things a farmer can change and find the plan with the best yield."""
    fert_levels = list(range(0, 325, 25))
    irrigation_options = ['No', 'Yes']
    ph_options = [farm['Soil_pH']]
    if not 6.0 <= farm['Soil_pH'] <= 7.0:
        ph_options.append(6.5)

    plans = [dict(with_fertilizer(farm, f), Irrigation_Used=irr, Soil_pH=ph)
             for irr in irrigation_options for ph in ph_options for f in fert_levels]
    yields = predict_many(plans)
    table = pd.DataFrame({
        'irrigation': [p['Irrigation_Used'] for p in plans],
        'ph': [p['Soil_pH'] for p in plans],
        'fert': [p['Fertilizer_kg_per_ha'] for p in plans],
        'yield': yields,
    })

    # Best irrigation & pH choice (using the best fertilizer amount for each)
    best = table.loc[table['yield'].idxmax()]
    best_irr, best_ph = best['irrigation'], best['ph']

    # Fertilizer: smallest amount that gives at least 93% of the best yield,
    # because extra fertilizer after that costs money but adds very little.
    curve = table[(table['irrigation'] == best_irr) & (table['ph'] == best_ph)]
    target = curve['yield'].max() * 0.93
    best_fert = float(curve[curve['yield'] >= target]['fert'].min())

    # Keep the farmer's own choice when the change makes almost no difference
    def gain_of(change):
        return predict_many([dict(farm, **change)])[0] - current_yield

    irr_change = {'Irrigation_Used': best_irr}
    if best_irr != farm['Irrigation_Used'] and gain_of(irr_change) < max(0.03 * current_yield, 0.05):
        best_irr = farm['Irrigation_Used']
    ph_change = {'Soil_pH': best_ph}
    if best_ph != farm['Soil_pH'] and gain_of(ph_change) < max(0.01 * current_yield, 0.03):
        best_ph = farm['Soil_pH']

    plan = dict(with_fertilizer(farm, best_fert), Irrigation_Used=best_irr, Soil_pH=best_ph)
    plan_yield = predict_many([plan])[0]
    if plan_yield < current_yield:            # never recommend something worse than now
        plan, plan_yield = dict(farm), current_yield
        best_fert, best_irr, best_ph = farm['Fertilizer_kg_per_ha'], farm['Irrigation_Used'], farm['Soil_pH']

    items = []

    # --- Fertilizer
    current_fert = farm['Fertilizer_kg_per_ha']
    fert_gain = round(predict_many([with_fertilizer(farm, best_fert)])[0] - current_yield, 2)
    if best_fert > current_fert + 20:
        items.append({'title': f'Increase fertilizer to about {best_fert:.0f} kg/ha',
                      'detail': f'About {best_fert / ACRES_PER_HECTARE:.0f} kg per acre, up from {current_fert:.0f} kg/ha. '
                                'More than this adds very little.',
                      'change': True, 'gain': fert_gain})
    elif best_fert < current_fert - 20:
        items.append({'title': f'Reduce fertilizer to about {best_fert:.0f} kg/ha',
                      'detail': f'About {best_fert / ACRES_PER_HECTARE:.0f} kg per acre, down from {current_fert:.0f} kg/ha. '
                                'Using more barely raises the yield, so you save money.',
                      'change': True, 'gain': fert_gain})
    else:
        items.append({'title': 'Your fertilizer amount is about right',
                      'detail': f'{current_fert:.0f} kg/ha is close to the best for this farm.',
                      'change': False, 'gain': 0})

    # --- Irrigation
    if best_irr != farm['Irrigation_Used']:
        irr_gain = round(gain_of({'Irrigation_Used': best_irr}), 2)
        if best_irr == 'Yes':
            items.append({'title': 'Start irrigating the crop',
                          'detail': 'Rain alone is not enough. Water during dry spells.',
                          'change': True, 'gain': irr_gain})
    elif farm['Irrigation_Used'] == 'Yes':
        items.append({'title': 'Keep irrigating',
                      'detail': 'It is clearly helping your yield.',
                      'change': False, 'gain': 0})
    else:
        items.append({'title': 'Irrigation is not needed',
                      'detail': 'Rainfall already covers what this crop needs.',
                      'change': False, 'gain': 0})

    # --- Soil pH
    if best_ph != farm['Soil_pH']:
        ph_gain = round(gain_of({'Soil_pH': best_ph}), 2)
        if farm['Soil_pH'] < 6.0:
            title, detail = ('Raise soil pH towards 6.5',
                             f'Soil is acidic (pH {farm["Soil_pH"]:g}). Spread agricultural lime before planting.')
        else:
            title, detail = ('Lower soil pH towards 6.5',
                             f'Soil is alkaline (pH {farm["Soil_pH"]:g}). Add compost, manure or sulphur.')
        items.append({'title': title, 'detail': detail, 'change': True, 'gain': ph_gain})
    elif 6.0 <= farm['Soil_pH'] <= 7.0:
        items.append({'title': 'Soil pH is in the ideal range',
                      'detail': f'pH {farm["Soil_pH"]:g} suits most crops.',
                      'change': False, 'gain': 0})

    return {
        'items': items,
        'tips': climate_tips(farm),
        'plan': {'Fertilizer_kg_per_ha': best_fert, 'Irrigation_Used': best_irr, 'Soil_pH': best_ph},
        'yield': plan_yield,
        'gain': round(plan_yield - current_yield, 2),
    }


def climate_tips(farm):
    """Simple advice about rainfall and temperature compared to what the crop prefers."""
    crop = farm['Crop']
    need = CROP_NEEDS[crop]
    tips = []
    rain, temp = farm['Rainfall_mm'], farm['Temperature_Celsius']

    if rain > need['water'] * 1.6:
        tips.append(f'Rainfall is well above what {crop.lower()} needs (about {need["water"]} mm). '
                    'Keep fields well drained.')
    elif rain < need['water'] * 0.6:
        tips.append(f'Rainfall is low for {crop.lower()} (it needs about {need["water"]} mm). '
                    + ('Irrigation is important here.' if farm['Irrigation_Used'] == 'No'
                       else 'Keep irrigating during dry spells.'))

    if temp > need['temp'] + 5:
        tips.append(f'It is hotter than {crop.lower()} prefers (about {need["temp"]} °C). '
                    'Earlier sowing or a heat-tolerant variety can help.')
    elif temp < need['temp'] - 5:
        tips.append(f'It is cooler than {crop.lower()} prefers (about {need["temp"]} °C). '
                    'Later sowing or a cold-tolerant variety can help.')

    if not tips:
        tips.append(f'Rainfall and temperature are suitable for {crop.lower()}.')
    return tips


@app.route('/')
def home():
    best = comparison.iloc[0]
    models = comparison[['Model', 'Accuracy (%)', 'MAE']].round(2).to_dict('records')
    return render_template('index.html', options=OPTIONS, ranges=RANGES, best=best, models=models,
                           records=TOTAL_RECORDS, mae=best_mae)


@app.route('/api/predict', methods=['POST'])
def api_predict():
    farm, errors = read_farm(request.get_json(silent=True) or {})
    if errors:
        return jsonify({'errors': errors}), 400

    prediction = predict_many([farm])[0]

    # What-if: same farm with different fertilizer amounts, with and without irrigation
    amounts = sorted({0, 60, 120, 200, int(farm['Fertilizer_kg_per_ha'])})
    scenarios = [dict(with_fertilizer(farm, a), Irrigation_Used=irr)
                 for irr in ['No', 'Yes'] for a in amounts]
    what_if = [{'irrigation': s['Irrigation_Used'], 'fertilizer': int(s['Fertilizer_kg_per_ha']), 'yield': y}
               for s, y in zip(scenarios, predict_many(scenarios))]

    low, high = crop_yield_range.loc[farm['Crop']]
    average = crop_country_avg.get((farm['Crop'], farm['Country']))

    return jsonify({
        'prediction': prediction,
        'likely': [round(max(prediction - best_rmse, 0), 2), round(prediction + best_rmse, 2)],
        'average': None if average is None else float(average),
        'range': [float(low), float(high)],
        'what_if': what_if,
        'recommendation': recommend(farm, prediction),
    })


@app.route('/api/sample')
def api_sample():
    """A random real farm from the dataset, to try the app quickly."""
    row = sample_farms.sample(1).iloc[0].to_dict()
    for col in ['Days_to_Harvest', 'Fertilizer_kg_per_ha']:
        row[col] = int(row[col])
    row['Year'] = min(date.today().year, RANGES['Year'][1])   # predict for this season
    return jsonify(row)


if __name__ == '__main__':
    app.run(debug=True)
