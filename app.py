"""Crop Yield Predictor - web app.

Run:  python app.py   then open http://127.0.0.1:5000
"""
import os
from datetime import date
from itertools import combinations

import joblib
import numpy as np
import pandas as pd
from flask import Flask, jsonify, render_template, request

import farmer_guide as fg
from texts import name, tr

app = Flask(__name__)

# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------
comparison = pd.read_csv('crop_yield_model_comparison.csv')   # sorted best first
BEST_MODEL = comparison.iloc[0]['Model']


def model_file(name):
    return os.path.join('models', name.lower().replace(' ', '_') + '.pkl')


# All six models (saved by the final notebook). If the models/ folder is missing,
# the app still works with the best model only.
MODELS = {}
for model_name in comparison['Model']:
    if os.path.exists(model_file(model_name)):
        MODELS[model_name] = joblib.load(model_file(model_name))
if BEST_MODEL not in MODELS:
    MODELS[BEST_MODEL] = joblib.load('best_crop_yield_model.pkl')

MODEL_INFO = [
    {'name': row['Model'], 'accuracy': round(row['Accuracy (%)'], 1), 'train_r2': round(row['Train R2'], 3),
     'test_r2': round(row['Test R2'], 3), 'mae': round(row['MAE'], 2), 'rmse': round(row['RMSE'], 2),
     'fit': row['Fit Status'], 'available': row['Model'] in MODELS, 'best': row['Model'] == BEST_MODEL}
    for _, row in comparison.iterrows()
]
RMSE = dict(zip(comparison['Model'], comparison['RMSE']))

# ---------------------------------------------------------------------------
# Form choices and checks
# ---------------------------------------------------------------------------
OPTIONS = {
    'Country': ['Argentina', 'Australia', 'Brazil', 'China', 'Egypt', 'France',
                'India', 'Nigeria', 'Pakistan', 'Turkey', 'USA', 'Ukraine'],
    'Region': ['North', 'East', 'South', 'West'],
    'Crop': ['Wheat', 'Maize', 'Rice', 'Soybean', 'Cotton', 'Barley'],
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
    'Weather_Condition': 'weather', 'Soil_pH': 'soil pH', 'Year': 'year',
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

ACRES_PER_HECTARE = 2.471


# ---------------------------------------------------------------------------
# Data (for averages, typical farms and sample farms)
# ---------------------------------------------------------------------------
def load_clean_data():
    """The raw dataset with the same basic cleaning as the notebook."""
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

NUMERIC = ['Soil_pH', 'Year', 'Rainfall_mm', 'Temperature_Celsius', 'Fertilizer_kg_per_ha',
           'Days_to_Harvest', 'Prev_5yr_Avg_Yield']
CATEGORICAL = ['Region', 'Soil_Type', 'Fertilizer_Used', 'Irrigation_Used', 'Weather_Condition']


def typical_farm(crop, country):
    """The most typical farm for this crop in this country: median numbers, most common categories."""
    rows = data[(data['Crop'] == crop) & (data['Country'] == country)]
    if len(rows) < 30:
        rows = data[data['Crop'] == crop]
    farm = {'Crop': crop, 'Country': country}
    for col in NUMERIC:
        farm[col] = float(rows[col].median())
    for col in CATEGORICAL:
        farm[col] = rows[col].mode().iloc[0]
    farm['Fertilizer_Used'] = 'Yes' if farm['Fertilizer_kg_per_ha'] > 0 else 'No'
    return farm


TYPICAL = {(c, k): typical_farm(c, k) for c in OPTIONS['Crop'] for k in OPTIONS['Country']}

# Starting values for the sliders when a crop is picked (medians from the data)
CROP_INFO = {}
for crop in OPTIONS['Crop']:
    rows = data[data['Crop'] == crop]
    need = CROP_NEEDS[crop]
    CROP_INFO[crop] = {
        'rain': round(float(rows['Rainfall_mm'].median()), -1),
        'temp': round(float(rows['Temperature_Celsius'].median()) * 2) / 2,
        'days': int(rows['Days_to_Harvest'].median()),
        'fert': int(round(float(rows['Fertilizer_kg_per_ha'].median()), -1)),
        'ph': 6.5,
        # the "good zone" shown on the sliders (same limits as the climate tips)
        'rain_zone': [round(need['water'] * 0.6), round(need['water'] * 1.6)],
        'temp_zone': [need['temp'] - 5, need['temp'] + 5],
        'range': [float(v) for v in crop_yield_range.loc[crop]],
    }

# Limits of the sliders on the page
SLIDERS = {
    'Rainfall_mm': {'min': 0, 'max': 3000, 'step': 10},
    'Temperature_Celsius': {'min': 0, 'max': 45, 'step': 0.5},
    'Soil_pH': {'min': 4, 'max': 9, 'step': 0.1},
    'Fertilizer_kg_per_ha': {'min': 0, 'max': 400, 'step': 5},
}

# Complete rows only (and inside the slider limits), so a "sample farm" always fills every field
sample_farms = data.dropna(subset=FEATURES)[FEATURES]
for col, s in SLIDERS.items():
    sample_farms = sample_farms[sample_farms[col].between(s['min'], s['max'])]


# ---------------------------------------------------------------------------
# Prediction helpers
# ---------------------------------------------------------------------------
def predict_many(farms, model_name):
    """Predict yield for a list of farms in one go."""
    predictions = MODELS[model_name].predict(pd.DataFrame(farms)[FEATURES])
    return [round(max(float(p), 0), 2) for p in predictions]


def with_fertilizer(farm, amount):
    return dict(farm, Fertilizer_kg_per_ha=float(amount),
                Fertilizer_Used='Yes' if amount > 0 else 'No')


def read_farm(data_in):
    """Check the form values and return (farm, errors)."""
    farm, errors = {}, []

    for col, choices in OPTIONS.items():
        value = data_in.get(col)
        if value not in choices:
            errors.append(f'Please choose the {LABELS[col]}.')
        farm[col] = value

    value = data_in.get('Irrigation_Used')
    if value not in ('Yes', 'No'):
        errors.append('Please choose whether the farm is irrigated.')
    farm['Irrigation_Used'] = value

    for col, (low, high) in RANGES.items():
        raw = data_in.get(col)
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

    # "Fertilizer used" follows from the amount
    if 'Fertilizer_kg_per_ha' in farm:
        farm['Fertilizer_Used'] = 'Yes' if farm['Fertilizer_kg_per_ha'] > 0 else 'No'

    # Previous yield is optional: use the typical value for this crop and country
    if not errors and farm['Prev_5yr_Avg_Yield'] is None:
        farm['Prev_5yr_Avg_Yield'] = float(crop_country_prev.get((farm['Crop'], farm['Country']), np.nan))

    return farm, errors


# ---------------------------------------------------------------------------
# Recommendations
# ---------------------------------------------------------------------------
def recommend(farm, current_yield, model_name, lang='en'):
    """Try the things a farmer can change and find the plan with the best yield."""
    predict = lambda farms: predict_many(farms, model_name)

    fert_levels = list(range(0, 325, 25))
    # Irrigation is only ever suggested, never taken away
    irrigation_options = ['No', 'Yes'] if farm['Irrigation_Used'] == 'No' else ['Yes']
    ph_options = [farm['Soil_pH']]
    if not 6.0 <= farm['Soil_pH'] <= 7.0:
        ph_options.append(6.5)

    plans = [dict(with_fertilizer(farm, f), Irrigation_Used=irr, Soil_pH=ph)
             for irr in irrigation_options for ph in ph_options for f in fert_levels]
    table = pd.DataFrame({
        'irrigation': [p['Irrigation_Used'] for p in plans],
        'ph': [p['Soil_pH'] for p in plans],
        'fert': [p['Fertilizer_kg_per_ha'] for p in plans],
        'yield': predict(plans),
    })

    # Best irrigation & pH choice (using the best fertilizer amount for each)
    best = table.loc[table['yield'].idxmax()]
    best_irr, best_ph = best['irrigation'], best['ph']

    # Fertilizer: smallest amount that gives at least 93% of the best yield,
    # because extra fertilizer after that costs money but adds very little.
    curve = table[(table['irrigation'] == best_irr) & (table['ph'] == best_ph)]
    target = curve['yield'].max() * 0.93
    best_fert = float(curve[curve['yield'] >= target]['fert'].min())

    def gain_of(change):
        return predict([dict(farm, **change)])[0] - current_yield

    # Keep the farmer's own choice when the change makes almost no difference
    if best_irr != farm['Irrigation_Used'] and gain_of({'Irrigation_Used': best_irr}) < max(0.03 * current_yield, 0.05):
        best_irr = farm['Irrigation_Used']
    if best_ph != farm['Soil_pH'] and gain_of({'Soil_pH': best_ph}) < max(0.01 * current_yield, 0.03):
        best_ph = farm['Soil_pH']

    plan = dict(with_fertilizer(farm, best_fert), Irrigation_Used=best_irr, Soil_pH=best_ph)
    if predict([plan])[0] < current_yield:            # never recommend something worse than now
        best_fert, best_irr, best_ph = farm['Fertilizer_kg_per_ha'], farm['Irrigation_Used'], farm['Soil_pH']

    items = []
    changes = {}   # key -> the change to the farm

    # --- Fertilizer
    current_fert = farm['Fertilizer_kg_per_ha']
    if abs(best_fert - current_fert) > 20:
        changes['fert'] = {'Fertilizer_kg_per_ha': best_fert, 'Fertilizer_Used': 'Yes' if best_fert > 0 else 'No'}
        more = best_fert > current_fert
        items.append({'key': 'fert', 'change': True,
                      'title': tr(lang, 'fert_more_title' if more else 'fert_less_title', kg=f'{best_fert:.0f}'),
                      'detail': tr(lang, 'fert_more_detail' if more else 'fert_less_detail')})
    else:
        items.append({'key': 'fert', 'change': False, 'title': tr(lang, 'fert_ok_title'),
                      'detail': tr(lang, 'fert_ok_detail', kg=f'{current_fert:.0f}')})

    # --- Irrigation
    if best_irr != farm['Irrigation_Used']:
        changes['irr'] = {'Irrigation_Used': best_irr}
        items.append({'key': 'irr', 'change': True, 'title': tr(lang, 'irr_start_title'),
                      'detail': tr(lang, 'irr_start_detail')})
    elif farm['Irrigation_Used'] == 'Yes':
        items.append({'key': 'irr', 'change': False, 'title': tr(lang, 'irr_keep_title'),
                      'detail': tr(lang, 'irr_keep_detail')})
    else:
        items.append({'key': 'irr', 'change': False, 'title': tr(lang, 'irr_none_title'),
                      'detail': tr(lang, 'irr_none_detail')})

    # --- Soil pH
    if best_ph != farm['Soil_pH']:
        changes['ph'] = {'Soil_pH': best_ph}
        acidic = farm['Soil_pH'] < 6.0
        items.append({'key': 'ph', 'change': True,
                      'title': tr(lang, 'ph_raise_title' if acidic else 'ph_lower_title'),
                      'detail': tr(lang, 'ph_raise_detail' if acidic else 'ph_lower_detail')})
    elif 6.0 <= farm['Soil_pH'] <= 7.0:
        items.append({'key': 'ph', 'change': False, 'title': tr(lang, 'ph_ok_title'),
                      'detail': tr(lang, 'ph_ok_detail', ph=f'{farm["Soil_pH"]:g}')})

    # Yield for every combination of the suggested changes (for the on/off switches)
    keys = list(changes)
    combo_farms, combo_keys = [], []
    for n in range(1, len(keys) + 1):
        for combo in combinations(keys, n):
            new_farm = dict(farm)
            for k in combo:
                new_farm.update(changes[k])
            combo_farms.append(new_farm)
            combo_keys.append(','.join(combo))
    combos = dict(zip(combo_keys, predict(combo_farms))) if combo_farms else {}
    combos[''] = current_yield

    for item in items:
        item['gain'] = round(combos[item['key']] - current_yield, 2) if item['change'] else 0

    all_keys = ','.join(keys)
    return {
        'items': items,
        'tips': climate_tips(farm, lang),
        'plan': {k: v for c in changes.values() for k, v in c.items()},
        'combos': combos,
        'yield': combos[all_keys],
        'gain': round(combos[all_keys] - current_yield, 2),
    }


def climate_tips(farm, lang='en'):
    """Simple advice about rainfall and temperature compared to what the crop prefers."""
    crop = farm['Crop']
    crop_name = name(lang, crop) if lang != 'en' else crop.lower()
    need = CROP_NEEDS[crop]
    tips = []
    rain, temp = farm['Rainfall_mm'], farm['Temperature_Celsius']

    if rain > need['water'] * 1.6:
        tips.append(tr(lang, 'rain_high', crop=crop_name, mm=need['water']))
    elif rain < need['water'] * 0.6:
        tips.append(tr(lang, 'rain_low', crop=crop_name, mm=need['water']) + ' '
                    + tr(lang, 'rain_low_irr_no' if farm['Irrigation_Used'] == 'No' else 'rain_low_irr_yes'))

    if temp > need['temp'] + 5:
        tips.append(tr(lang, 'too_hot', crop=crop_name, temp=need['temp']))
    elif temp < need['temp'] - 5:
        tips.append(tr(lang, 'too_cold', crop=crop_name, temp=need['temp']))
    return tips


# ---------------------------------------------------------------------------
# "Why this number?"
# ---------------------------------------------------------------------------
def explain(farm, prediction, model_name, lang='en'):
    """How much each detail moves the yield compared with a typical farm of this crop and country.

    For each detail we put the typical value back (keeping everything else as it is)
    and see how the prediction changes. Works the same way for all six models.
    """
    typical = TYPICAL[(farm['Crop'], farm['Country'])]
    L = lambda key, **v: tr(lang, key, **v)
    tests = [
        ('Rainfall_mm', L('why_rain', mm=f'{farm["Rainfall_mm"]:.0f}'), {'Rainfall_mm': typical['Rainfall_mm']}),
        ('Temperature_Celsius', L('why_temp', t=f'{farm["Temperature_Celsius"]:g}'),
         {'Temperature_Celsius': typical['Temperature_Celsius']}),
        ('Irrigation_Used', L('why_irr_yes' if farm['Irrigation_Used'] == 'Yes' else 'why_irr_no'),
         {'Irrigation_Used': typical['Irrigation_Used']}),
        ('Fertilizer', L('why_fert', kg=f'{farm["Fertilizer_kg_per_ha"]:.0f}'),
         {'Fertilizer_kg_per_ha': typical['Fertilizer_kg_per_ha'], 'Fertilizer_Used': typical['Fertilizer_Used']}),
        ('Soil_pH', L('why_ph', ph=f'{farm["Soil_pH"]:g}'), {'Soil_pH': typical['Soil_pH']}),
        ('Soil_Type', L('why_soil', soil=name(lang, farm['Soil_Type'])), {'Soil_Type': typical['Soil_Type']}),
        ('Weather_Condition', L('why_weather', w=name(lang, farm['Weather_Condition'])),
         {'Weather_Condition': typical['Weather_Condition']}),
        ('Region', L('why_region', r=name(lang, farm['Region'])), {'Region': typical['Region']}),
        ('Days_to_Harvest', L('why_days', d=f'{farm["Days_to_Harvest"]:.0f}'),
         {'Days_to_Harvest': typical['Days_to_Harvest']}),
        ('Prev_5yr_Avg_Yield', L('why_past', y=f'{farm["Prev_5yr_Avg_Yield"]:.1f}'),
         {'Prev_5yr_Avg_Yield': typical['Prev_5yr_Avg_Yield']}),
        ('Year', L('why_year', y=f'{farm["Year"]:.0f}'), {'Year': typical['Year']}),
    ]
    farms = [dict(farm, **change) for _, _, change in tests] + [typical]
    results = predict_many(farms, model_name)
    effects = [{'key': key, 'label': label, 'effect': round(prediction - y, 2)}
               for (key, label, _), y in zip(tests, results[:-1])]
    effects = [e for e in effects if abs(e['effect']) >= 0.02]
    effects.sort(key=lambda e: -abs(e['effect']))
    return {'items': effects[:6], 'typical': results[-1]}


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.route('/')
def home():
    return render_template('index.html', options=OPTIONS, ranges=RANGES, sliders=SLIDERS, crop_info=CROP_INFO,
                           models=MODEL_INFO, best_model=BEST_MODEL, records=TOTAL_RECORDS,
                           this_year=min(date.today().year, RANGES['Year'][1]))


@app.route('/api/predict', methods=['POST'])
def api_predict():
    body = request.get_json(silent=True) or {}
    lang = 'ur' if body.get('lang') == 'ur' else 'en'
    model_name = body.get('model') if body.get('model') in MODELS else BEST_MODEL
    farm, errors = read_farm(body)
    if errors:
        return jsonify({'errors': errors}), 400

    prediction = predict_many([farm], model_name)[0]

    # What-if curve: yield at different fertilizer amounts, with and without irrigation
    amounts = list(range(0, 325, 25))
    scenarios = [dict(with_fertilizer(farm, a), Irrigation_Used=irr) for irr in ['No', 'Yes'] for a in amounts]
    values = predict_many(scenarios, model_name)

    rmse = RMSE[model_name]
    average = crop_country_avg.get((farm['Crop'], farm['Country']))

    return jsonify({
        'model': model_name,
        'prediction': prediction,
        'likely': [round(max(prediction - rmse, 0), 2), round(prediction + rmse, 2)],
        'average': None if average is None else float(average),
        'range': CROP_INFO[farm['Crop']]['range'],
        'curve': {'fert': amounts, 'No': values[:len(amounts)], 'Yes': values[len(amounts):]},
        'why': explain(farm, prediction, model_name, lang),
        'recommendation': recommend(farm, prediction, model_name, lang),
        'farm': farm,
    })


# ---------------------------------------------------------------------------
# Farmer mode: simple answers in, advice in maunds per acre and bags per acre out
# ---------------------------------------------------------------------------
RAIN_LEVELS = {'low': 0.5, 'normal': 1.0, 'high': 1.7}       # times the usual rain for this crop and country
HEAT_LEVELS = {'cool': -5, 'normal': 0, 'hot': 5}            # °C added to the usual temperature
RAIN_WEATHER = {'low': 'Sunny', 'high': 'Rainy'}


def clamp(col, value):
    low, high = RANGES[col]
    return float(min(max(value, low), high))


def farm_from_answers(answers, crop):
    """Build a full farm from the few simple answers; anything not answered is typical for the area."""
    country = answers.get('Country') if answers.get('Country') in OPTIONS['Country'] else 'Pakistan'
    farm = dict(TYPICAL[(crop, country)])
    farm['Year'] = float(min(date.today().year, RANGES['Year'][1]))
    farm['Prev_5yr_Avg_Yield'] = float(crop_country_prev.get((crop, country), farm['Prev_5yr_Avg_Yield']))

    if answers.get('Region') in OPTIONS['Region']:
        farm['Region'] = answers['Region']
    if answers.get('Soil_Type') in OPTIONS['Soil_Type']:
        farm['Soil_Type'] = answers['Soil_Type']
    if answers.get('Irrigation_Used') in ('Yes', 'No'):
        farm['Irrigation_Used'] = answers['Irrigation_Used']
    rain = answers.get('rain')
    if rain in RAIN_LEVELS:
        farm['Rainfall_mm'] = clamp('Rainfall_mm', farm['Rainfall_mm'] * RAIN_LEVELS[rain])
        if rain in RAIN_WEATHER:
            farm['Weather_Condition'] = RAIN_WEATHER[rain]
    heat = answers.get('heat')
    if heat in HEAT_LEVELS:
        farm['Temperature_Celsius'] = clamp('Temperature_Celsius', farm['Temperature_Celsius'] + HEAT_LEVELS[heat])
    fert_known = False
    try:
        bags = float(answers.get('bags'))
        farm['Fertilizer_kg_per_ha'] = clamp('Fertilizer_kg_per_ha', fg.kg_per_ha_from_bags(bags))
        fert_known = True
    except (TypeError, ValueError):
        pass
    farm['Fertilizer_Used'] = 'Yes' if farm['Fertilizer_kg_per_ha'] > 0 else 'No'
    return farm, fert_known


@app.route('/api/farmer', methods=['POST'])
def api_farmer():
    """Predicted harvest and the Kisan guide for one crop."""
    body = request.get_json(silent=True) or {}
    lang = 'ur' if body.get('lang') == 'ur' else 'en'
    crop = body.get('Crop')
    if crop not in OPTIONS['Crop']:
        return jsonify({'errors': ['Please choose a crop.']}), 400

    farm, fert_known = farm_from_answers(body, crop)
    prediction = predict_many([farm], BEST_MODEL)[0]
    reco = recommend(farm, prediction, BEST_MODEL, lang)
    average = crop_country_avg.get((crop, farm['Country']))
    return jsonify({
        'crop': crop,
        'country': farm['Country'],
        'maunds': fg.maunds_per_acre(prediction),
        'likely': [fg.maunds_per_acre(max(prediction - RMSE[BEST_MODEL], 0)),
                   fg.maunds_per_acre(prediction + RMSE[BEST_MODEL])],
        'average': None if average is None else fg.maunds_per_acre(float(average)),
        'potential': fg.maunds_per_acre(reco['yield']),
        'season': fg.season(lang, crop),
        'guide': fg.build_guide(lang, farm, prediction, reco, CROP_NEEDS, ph_known=False, fert_known=fert_known),
        'farm': farm,
    })


@app.route('/api/crops', methods=['POST'])
def api_crops():
    """For new farmers: the expected harvest of every crop on this land, best first."""
    body = request.get_json(silent=True) or {}
    lang = 'ur' if body.get('lang') == 'ur' else 'en'
    farms = [farm_from_answers(body, crop)[0] for crop in OPTIONS['Crop']]
    predictions = predict_many(farms, BEST_MODEL)
    rows = []
    for crop, farm, p in zip(OPTIONS['Crop'], farms, predictions):
        average = crop_country_avg.get((crop, farm['Country']))
        # how this land compares with the usual harvest of this crop in the country (1.0 = usual)
        score = p / float(average) if average else 1.0
        rows.append({'crop': crop, 'maunds': fg.maunds_per_acre(p), 'season': fg.season(lang, crop),
                     'average': None if average is None else fg.maunds_per_acre(float(average)),
                     'score': round(score, 2)})
    # maunds of different crops are not worth the same, so rank by how well each crop suits this land
    rows.sort(key=lambda r: -r['score'])
    return jsonify({'crops': rows})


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
