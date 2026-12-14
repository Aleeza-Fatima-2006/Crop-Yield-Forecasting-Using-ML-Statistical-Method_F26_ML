"""Kisan guide: simple, practical advice for farmers, in English and Urdu.

Units farmers in Pakistan use:
  yield      -> maunds (1 maund = 40 kg) per acre
  fertilizer -> 50 kg bags per acre
The model's own advice (how much fertilizer, whether to irrigate, soil pH) is turned
into these units; the rest is general good farming practice.
"""
from texts import name

ACRES_PER_HECTARE = 2.471
KG_PER_MAUND = 40
KG_PER_BAG = 50


def maunds_per_acre(t_per_ha):
    return round(t_per_ha * 1000 / ACRES_PER_HECTARE / KG_PER_MAUND, 1)


def bags_per_acre(kg_per_ha):
    """Rounded to the nearest half bag."""
    return round(kg_per_ha / ACRES_PER_HECTARE / KG_PER_BAG * 2) / 2


def kg_per_ha_from_bags(bags):
    return bags * KG_PER_BAG * ACRES_PER_HECTARE


SEASON = {'Wheat': 'rabi', 'Barley': 'rabi', 'Rice': 'kharif', 'Cotton': 'kharif',
          'Maize': 'both', 'Soybean': 'both'}

# Big markets and buyers in Pakistan for each crop, by part of the country.
# These are the main trading centres for each crop; the farmer should still compare
# with the nearest mandi, because transport costs money.
MARKETS = {
    'Wheat':   {'North': ['Rawalpindi', 'Peshawar', 'Mardan'], 'East': ['Lahore', 'Faisalabad', 'Gujranwala'],
                'South': ['Hyderabad', 'Sukkur', 'Karachi'], 'West': ['Quetta', 'Dera Ismail Khan', 'Dera Ghazi Khan']},
    'Barley':  {'North': ['Rawalpindi', 'Peshawar'], 'East': ['Lahore', 'Faisalabad'],
                'South': ['Hyderabad', 'Karachi'], 'West': ['Quetta', 'Dera Ismail Khan']},
    'Rice':    {'North': ['Gujranwala', 'Sialkot'], 'East': ['Gujranwala', 'Sheikhupura', 'Hafizabad'],
                'South': ['Larkana', 'Shikarpur', 'Karachi'], 'West': ['Jacobabad', 'Naseerabad', 'Larkana']},
    'Cotton':  {'North': ['Faisalabad', 'Multan'], 'East': ['Faisalabad', 'Multan', 'Khanewal'],
                'South': ['Sanghar', 'Hyderabad', 'Mirpur Khas'], 'West': ['Dera Ghazi Khan', 'Multan', 'Rahim Yar Khan']},
    'Maize':   {'North': ['Mardan', 'Peshawar', 'Rawalpindi'], 'East': ['Okara', 'Sahiwal', 'Faisalabad', 'Lahore'],
                'South': ['Hyderabad', 'Karachi'], 'West': ['Dera Ismail Khan', 'Multan']},
    'Soybean': {'North': ['Lahore', 'Faisalabad'], 'East': ['Lahore', 'Faisalabad'],
                'South': ['Karachi'], 'West': ['Karachi', 'Multan']},
}

CITY_UR = {
    'Rawalpindi': 'راولپنڈی', 'Peshawar': 'پشاور', 'Mardan': 'مردان', 'Lahore': 'لاہور', 'Faisalabad': 'فیصل آباد',
    'Gujranwala': 'گوجرانوالہ', 'Hyderabad': 'حیدرآباد', 'Sukkur': 'سکھر', 'Karachi': 'کراچی', 'Quetta': 'کوئٹہ',
    'Dera Ismail Khan': 'ڈیرہ اسماعیل خان', 'Dera Ghazi Khan': 'ڈیرہ غازی خان', 'Sialkot': 'سیالکوٹ',
    'Sheikhupura': 'شیخوپورہ', 'Hafizabad': 'حافظ آباد', 'Larkana': 'لاڑکانہ', 'Shikarpur': 'شکارپور',
    'Jacobabad': 'جیکب آباد', 'Naseerabad': 'نصیر آباد', 'Multan': 'ملتان', 'Khanewal': 'خانیوال',
    'Sanghar': 'سانگھڑ', 'Mirpur Khas': 'میرپور خاص', 'Rahim Yar Khan': 'رحیم یار خان', 'Okara': 'اوکاڑہ',
    'Sahiwal': 'ساہیوال',
}


def city(lang, value):
    return CITY_UR.get(value, value) if lang == 'ur' else value

G = {
    'en': {
        'title_soil': 'Fix and feed your soil',
        'soil_test': 'Get your soil tested at the Agriculture Department soil-testing lab. It tells you exactly what your land needs.',
        'ph_acid': 'Your soil is acidic (pH {ph}). Spread agricultural lime before sowing.',
        'ph_alkaline': 'Your soil is alkaline (pH {ph}). Add gypsum and farmyard manure to improve it.',
        'ph_good': 'Your soil pH ({ph}) is good. Keep it that way with farmyard manure.',
        'salt_sign': 'If a white crust (salt) forms on the soil, or water stands on top for a long time, the land is salty. Gypsum helps: ask the lab how much.',
        'manure': 'Every year or two, mix well-rotted farmyard manure into the soil, about 8–10 tons per acre. It holds water and feeds the crop.',
        'soil_Sandy': 'Sandy soil dries out fast and loses fertilizer. Add extra manure, and water a little but often.',
        'soil_Clay': 'Clay soil holds water and gets hard. Do not plough it when wet, and let extra water drain away.',
        'soil_Loam': 'Loam is the best farm soil. Keep it healthy with manure and by changing crops each year.',
        'soil_Silt': 'Silty soil is fertile but forms a hard crust. Break the crust lightly after rain so seedlings can come up.',
        'soil_Peaty': 'Peaty soil stays wet. Make drains so the roots get air.',
        'soil_Chalky': 'Chalky soil can be short of zinc and iron. A soil test shows if you need zinc sulphate.',
        'no_burn': 'Do not burn crop leftovers (stubble). Mix them into the soil instead.',

        'title_fert': 'Fertilizer',
        'n_bags': '{n} bags',
        'one_bag': '1 bag',
        'no_fert': 'no fertilizer',
        'fert_more': 'Use about {bags} per acre in total (50 kg bags). Now you use about {cur}.',
        'fert_more_unknown': 'Use about {bags} per acre in total (50 kg bags).',
        'fert_less': 'About {bags} per acre is enough (50 kg bags). More fertilizer costs money but adds very little.',
        'fert_ok': 'Your fertilizer, about {cur} per acre, is about right. Keep using the same.',
        'fert_split': 'Put DAP at sowing. Give urea in 2–3 parts with the first waterings, not all at once.',
        'fert_split_soy': 'Soybean makes much of its own nitrogen. Use mostly DAP at sowing and only a little urea.',
        'fert_moist': 'Spread fertilizer on moist soil, and not just before heavy rain, or it washes away.',

        'title_water': 'Water',
        'irr_add': 'Watering this crop would add about {m} maunds per acre. If you can, arrange canal or tubewell water for dry spells.',
        'irr_keep': 'Keep watering: it is clearly helping your crop.',
        'irr_none': 'Rain is enough for this crop where you are. Water only in a long dry spell.',
        'stage_Wheat': 'Most important waterings: about 3 weeks after sowing, at flowering, and when the grain is filling.',
        'stage_Barley': 'Barley needs little water: 2–3 waterings are usually enough.',
        'stage_Rice': 'Keep 2–3 inches of standing water for the first weeks after transplanting. Stop watering about 2 weeks before harvest.',
        'stage_Cotton': 'Water matters most when flowers and bolls form. Do not let water stand in the field.',
        'stage_Maize': 'Never let maize go thirsty when the tassels and silk appear.',
        'stage_Soybean': 'Water at flowering and when the pods are filling.',
        'rain_low': 'Rain is low for {crop} this season, so every watering counts.',
        'rain_high': 'There is a lot of rain for {crop}. Keep a path for extra water to drain out.',
        'laser': 'A laser-levelled field uses less water and the crop grows evenly.',

        'title_seed': 'Seed and sowing time',
        'sow_Wheat': 'Sow wheat in November. Every week of delay after that lowers the yield.',
        'sow_Barley': 'Sow barley from late October to November.',
        'sow_Rice': 'Raise the nursery in late May–June and transplant in late June–July.',
        'sow_Cotton': 'Sow cotton from April to May (earlier in Sindh).',
        'sow_Maize': 'Spring maize: February–March. Autumn maize: late July–August.',
        'sow_Soybean': 'Sow soybean in spring (February–March) or in summer (July).',
        'sow_other': 'Sow at the time your local agriculture office recommends. Late sowing usually lowers the yield.',
        'seed_cert': 'Buy certified seed of an approved variety from a trusted dealer, and keep the receipt.',
        'seed_treat': 'Treat the seed with a seed-dressing medicine before sowing; your dealer can tell you which one.',

        'title_care': 'Looking after the crop',
        'weeds': 'Remove weeds in the first 30–40 days. That is when they steal the most food and water.',
        'pests': 'Walk through the field every week and look under the leaves. Spray only when you see damage, and use the right dose.',
        'rotate': 'Change the crop each season, for example grow a pulse or berseem after wheat, to keep the soil healthy.',
        'extension': 'The district agriculture extension office gives free advice. Show them your crop if something looks wrong.',

        'title_sell': 'Where and how to sell',
        'buyers_Wheat': 'Sell wheat at the grain market (mandi) or to flour mills. If the government announces wheat buying, register at the food department centre.',
        'buyers_Barley': 'Sell barley at the grain market or to animal-feed buyers.',
        'buyers_Rice': 'Sell paddy to rice mills or at the grain market. Ask 2–3 mills for their rate before you sell.',
        'buyers_Cotton': 'Sell cotton (phutti) to ginning factories. Keep it clean and dry: trash mixed in lowers the price.',
        'buyers_Maize': 'Sell maize to poultry-feed mills, starch factories or at the grain market.',
        'buyers_Soybean': 'Sell soybean to oil mills and feed mills.',
        'buyers_other': 'Sell at the nearest grain market, or directly to mills that buy {crop}.',
        'dry': 'Dry the grain well before selling. Wet grain gets a lower price and can rot.',
        'compare': 'Ask the rate in 2–3 nearby markets, or from other farmers, before you sell.',
        'store': 'Prices are usually lowest right at harvest. If you can store the grain safe and dry, selling part of it later can earn more.',
        'scale': 'Weigh your crop on a trusted scale and get a written receipt.',
        'loan': 'Be careful with advance loans from middlemen (arhti): they can force you to sell cheap. Selling together with neighbours gets a better rate.',

        'markets_near': 'Big buyers near you: {cities}. Compare their rate with your nearest mandi, because transport also costs money.',

        # one short sentence per card, for the big picture cards and for reading aloud
        'short_soil': 'Mix farmyard manure into your soil',
        'short_soil_acid': 'Spread lime on your field',
        'short_soil_alkaline': 'Add gypsum to your field',
        'short_fert_change': 'Put {bags} of fertilizer in each acre',
        'short_fert_ok': 'Keep the same fertilizer: {cur} per acre',
        'short_water_add': 'Give water to your crop',
        'short_water_keep': 'Keep watering your crop',
        'short_water_none': 'Rain is enough. Water only in a long dry spell',
        'short_sow_Wheat': 'Sow in November', 'short_sow_Barley': 'Sow from late October to November',
        'short_sow_Rice': 'Transplant in late June to July', 'short_sow_Cotton': 'Sow in April to May',
        'short_sow_Maize': 'Sow in February to March, or late July to August', 'short_sow_Soybean': 'Sow in February to March, or July',
        'short_sow_other': 'Use good seed and sow on time',
        'short_care': 'Pull out weeds in the first month',
        'short_sell': 'Sell where the rate is best',

        'season_rabi': 'Rabi (winter) crop · sow Oct–Dec',
        'season_kharif': 'Kharif (summer) crop · sow Apr–Jul',
        'season_both': 'Spring or summer crop',
    },
    'ur': {
        'title_soil': 'اپنی مٹی کو بہتر بنائیں',
        'soil_test': 'محکمہ زراعت کی تجزیہ اراضی لیبارٹری سے اپنی مٹی ٹیسٹ کروائیں۔ اس سے پتا چلتا ہے کہ آپ کی زمین کو اصل میں کیا چاہیے۔',
        'ph_acid': 'آپ کی مٹی تیزابی ہے (پی ایچ {ph})۔ بوائی سے پہلے زرعی چونا بکھیریں۔',
        'ph_alkaline': 'آپ کی مٹی کھاری ہے (پی ایچ {ph})۔ اسے بہتر بنانے کے لیے جپسم اور گوبر کی کھاد ڈالیں۔',
        'ph_good': 'آپ کی مٹی کی پی ایچ ({ph}) اچھی ہے۔ گوبر کی کھاد ڈال کر اسے ایسا ہی رکھیں۔',
        'salt_sign': 'اگر زمین پر سفید تہہ (کلر) جم جائے یا پانی دیر تک کھڑا رہے تو زمین کلراٹھی ہے۔ جپسم ڈالنے سے فائدہ ہوتا ہے، مقدار لیبارٹری سے پوچھیں۔',
        'manure': 'ہر ایک دو سال بعد گلی سڑی گوبر کی کھاد، تقریباً 8 سے 10 ٹن فی ایکڑ، زمین میں ملائیں۔ یہ پانی روکتی ہے اور فصل کو خوراک دیتی ہے۔',
        'soil_Sandy': 'ریتلی مٹی جلدی سوکھ جاتی ہے اور کھاد بہا لے جاتی ہے۔ زیادہ گوبر کی کھاد ڈالیں اور تھوڑا تھوڑا مگر بار بار پانی دیں۔',
        'soil_Clay': 'چکنی مٹی پانی روکتی ہے اور سخت ہو جاتی ہے۔ گیلی ہو تو ہل نہ چلائیں، اور فالتو پانی نکلنے کا راستہ بنائیں۔',
        'soil_Loam': 'میرا زمین کھیتی کے لیے سب سے اچھی ہے۔ گوبر کی کھاد اور ہر سال فصل بدل کر اسے صحت مند رکھیں۔',
        'soil_Silt': 'بھل والی مٹی زرخیز ہوتی ہے مگر اوپر سخت تہہ بن جاتی ہے۔ بارش کے بعد ہلکی گوڈی کریں تاکہ پودے آسانی سے نکلیں۔',
        'soil_Peaty': 'دلدلی مٹی گیلی رہتی ہے۔ نالیاں بنائیں تاکہ جڑوں کو ہوا ملے۔',
        'soil_Chalky': 'چونے والی مٹی میں زنک اور آئرن کی کمی ہو سکتی ہے۔ مٹی کے ٹیسٹ سے پتا چلے گا کہ زنک سلفیٹ کی ضرورت ہے یا نہیں۔',
        'no_burn': 'فصل کی باقیات (مڈھ اور پرالی) کو آگ نہ لگائیں بلکہ زمین میں ملا دیں۔',

        'title_fert': 'کھاد',
        'n_bags': '{n} بوریاں',
        'one_bag': '1 بوری',
        'no_fert': 'کوئی کھاد نہیں',
        'fert_more': 'کل ملا کر تقریباً {bags} فی ایکڑ ڈالیں (50 کلو والی بوری)۔ ابھی آپ تقریباً {cur} ڈال رہے ہیں۔',
        'fert_more_unknown': 'کل ملا کر تقریباً {bags} فی ایکڑ ڈالیں (50 کلو والی بوری)۔',
        'fert_less': 'تقریباً {bags} فی ایکڑ کافی ہیں (50 کلو والی بوری)۔ زیادہ کھاد پر پیسے لگتے ہیں مگر پیداوار بہت کم بڑھتی ہے۔',
        'fert_ok': 'آپ کی کھاد، تقریباً {cur} فی ایکڑ، ٹھیک ہے۔ اتنی ہی ڈالتے رہیں۔',
        'fert_split': 'ڈی اے پی بوائی کے وقت ڈالیں۔ یوریا ایک ساتھ نہیں بلکہ 2 سے 3 حصوں میں پہلے پانیوں کے ساتھ دیں۔',
        'fert_split_soy': 'سویابین اپنی نائٹروجن کافی حد تک خود بناتی ہے۔ بوائی پر زیادہ تر ڈی اے پی ڈالیں اور یوریا تھوڑی۔',
        'fert_moist': 'کھاد نم زمین پر ڈالیں، اور تیز بارش سے ذرا پہلے نہ ڈالیں ورنہ بہہ جائے گی۔',

        'title_water': 'پانی',
        'irr_add': 'اس فصل کو پانی دینے سے تقریباً {m} من فی ایکڑ پیداوار بڑھ سکتی ہے۔ ہو سکے تو خشک دنوں کے لیے نہری یا ٹیوب ویل کے پانی کا انتظام کریں۔',
        'irr_keep': 'پانی دیتے رہیں: اس سے آپ کی فصل کو واضح فائدہ ہو رہا ہے۔',
        'irr_none': 'آپ کے علاقے میں اس فصل کے لیے بارش کافی ہے۔ صرف لمبے خشک وقفے میں پانی دیں۔',
        'stage_Wheat': 'سب سے ضروری پانی: بوائی کے تقریباً 3 ہفتے بعد، پھول آنے پر، اور جب دانہ بن رہا ہو۔',
        'stage_Barley': 'جَو کو کم پانی چاہیے: عام طور پر 2 سے 3 پانی کافی ہوتے ہیں۔',
        'stage_Rice': 'پنیری لگانے کے بعد پہلے چند ہفتے کھیت میں 2 سے 3 انچ پانی کھڑا رکھیں۔ کٹائی سے تقریباً 2 ہفتے پہلے پانی بند کر دیں۔',
        'stage_Cotton': 'پھول اور ٹینڈے بنتے وقت پانی سب سے ضروری ہے۔ کھیت میں پانی کھڑا نہ ہونے دیں۔',
        'stage_Maize': 'جب مکئی کی جھنڈی اور سٹے کے بال نکلیں تو اسے ہرگز پیاسا نہ رہنے دیں۔',
        'stage_Soybean': 'پھول آنے پر اور جب پھلیاں بھر رہی ہوں تب پانی دیں۔',
        'rain_low': 'اس موسم میں {crop} کے لیے بارش کم ہے، اس لیے ہر پانی اہم ہے۔',
        'rain_high': '{crop} کے لیے بارش بہت زیادہ ہے۔ فالتو پانی نکلنے کا راستہ رکھیں۔',
        'laser': 'لیزر سے ہموار کیا گیا کھیت کم پانی لیتا ہے اور فصل ایک جیسی اگتی ہے۔',

        'title_seed': 'بیج اور بوائی کا وقت',
        'sow_Wheat': 'گندم نومبر میں کاشت کریں۔ اس کے بعد ہر ہفتے کی دیر سے پیداوار کم ہوتی ہے۔',
        'sow_Barley': 'جَو اکتوبر کے آخر سے نومبر تک کاشت کریں۔',
        'sow_Rice': 'پنیری مئی کے آخر سے جون میں لگائیں اور جون کے آخر سے جولائی میں کھیت میں منتقل کریں۔',
        'sow_Cotton': 'کپاس اپریل سے مئی تک کاشت کریں (سندھ میں اس سے پہلے)۔',
        'sow_Maize': 'بہاریہ مکئی: فروری سے مارچ۔ خریف مکئی: جولائی کے آخر سے اگست۔',
        'sow_Soybean': 'سویابین بہار (فروری سے مارچ) یا گرمیوں (جولائی) میں کاشت کریں۔',
        'sow_other': 'اپنے علاقے کے محکمہ زراعت کے بتائے ہوئے وقت پر بوائی کریں۔ دیر سے بوائی سے عموماً پیداوار کم ہوتی ہے۔',
        'seed_cert': 'منظور شدہ قسم کا تصدیق شدہ بیج کسی بھروسے والے ڈیلر سے خریدیں اور رسید سنبھال کر رکھیں۔',
        'seed_treat': 'بوائی سے پہلے بیج کو پھپھوندی کش دوائی لگائیں؛ کون سی، یہ ڈیلر بتا دے گا۔',

        'title_care': 'فصل کی دیکھ بھال',
        'weeds': 'پہلے 30 سے 40 دنوں میں جڑی بوٹیاں نکالیں۔ یہی وہ وقت ہے جب وہ سب سے زیادہ خوراک اور پانی چھینتی ہیں۔',
        'pests': 'ہر ہفتے کھیت کا چکر لگائیں اور پتوں کے نیچے دیکھیں۔ نقصان نظر آئے تب ہی سپرے کریں اور صحیح مقدار میں کریں۔',
        'rotate': 'ہر موسم فصل بدلیں، مثلاً گندم کے بعد دال یا برسیم لگائیں، تاکہ زمین صحت مند رہے۔',
        'extension': 'ضلعی محکمہ زراعت (توسیع) مفت مشورہ دیتا ہے۔ فصل میں کوئی مسئلہ لگے تو انہیں دکھائیں۔',

        'title_sell': 'کہاں اور کیسے بیچیں',
        'buyers_Wheat': 'گندم غلہ منڈی یا فلور ملوں کو بیچیں۔ اگر حکومت گندم خریدنے کا اعلان کرے تو محکمہ خوراک کے مرکز پر رجسٹریشن کروائیں۔',
        'buyers_Barley': 'جَو غلہ منڈی میں یا جانوروں کی خوراک خریدنے والوں کو بیچیں۔',
        'buyers_Rice': 'دھان رائس ملوں یا غلہ منڈی میں بیچیں۔ بیچنے سے پہلے 2 سے 3 ملوں سے ریٹ پوچھیں۔',
        'buyers_Cotton': 'پھٹی جننگ فیکٹریوں کو بیچیں۔ اسے صاف اور خشک رکھیں؛ کچرا ملنے سے ریٹ کم ہو جاتا ہے۔',
        'buyers_Maize': 'مکئی پولٹری فیڈ ملوں، نشاستہ (سٹارچ) فیکٹریوں یا غلہ منڈی میں بیچیں۔',
        'buyers_Soybean': 'سویابین تیل نکالنے والی ملوں اور فیڈ ملوں کو بیچیں۔',
        'buyers_other': 'قریبی غلہ منڈی میں یا براہ راست ان ملوں کو بیچیں جو {crop} خریدتی ہیں۔',
        'dry': 'بیچنے سے پہلے دانہ اچھی طرح سکھائیں۔ گیلے دانے کا ریٹ کم ملتا ہے اور وہ خراب بھی ہو سکتا ہے۔',
        'compare': 'بیچنے سے پہلے 2 سے 3 قریبی منڈیوں یا دوسرے کسانوں سے ریٹ معلوم کریں۔',
        'store': 'کٹائی کے فوراً بعد ریٹ عموماً سب سے کم ہوتا ہے۔ اگر دانہ محفوظ اور خشک رکھ سکیں تو کچھ حصہ بعد میں بیچنے سے زیادہ پیسے مل سکتے ہیں۔',
        'scale': 'فصل کسی بھروسے والے کنڈے پر تلوائیں اور لکھی ہوئی رسید لیں۔',
        'loan': 'آڑھتی سے پیشگی قرض لینے میں احتیاط کریں؛ اس سے سستا بیچنے پر مجبور ہو سکتے ہیں۔ پڑوسیوں کے ساتھ مل کر بیچنے سے بہتر ریٹ ملتا ہے۔',

        'markets_near': 'آپ کے قریب بڑے خریدار: {cities}۔ ان کا ریٹ اپنی قریبی منڈی سے ملائیں، کیونکہ کرایہ بھی لگتا ہے۔',

        'short_soil': 'اپنی زمین میں گوبر کی کھاد ملائیں',
        'short_soil_acid': 'کھیت میں چونا بکھیریں',
        'short_soil_alkaline': 'کھیت میں جپسم ڈالیں',
        'short_fert_change': 'ہر ایکڑ میں {bags} کھاد ڈالیں',
        'short_fert_ok': 'کھاد اتنی ہی رکھیں: {cur} فی ایکڑ',
        'short_water_add': 'اپنی فصل کو پانی دیں',
        'short_water_keep': 'فصل کو پانی دیتے رہیں',
        'short_water_none': 'بارش کافی ہے۔ صرف لمبی خشکی میں پانی دیں',
        'short_sow_Wheat': 'نومبر میں بوائی کریں', 'short_sow_Barley': 'اکتوبر کے آخر سے نومبر تک بوائی کریں',
        'short_sow_Rice': 'جون کے آخر سے جولائی میں پنیری لگائیں', 'short_sow_Cotton': 'اپریل سے مئی میں بوائی کریں',
        'short_sow_Maize': 'فروری سے مارچ، یا جولائی کے آخر سے اگست میں بوائی کریں', 'short_sow_Soybean': 'فروری سے مارچ، یا جولائی میں بوائی کریں',
        'short_sow_other': 'اچھا بیج لیں اور وقت پر بوائی کریں',
        'short_care': 'پہلے مہینے میں جڑی بوٹیاں نکالیں',
        'short_sell': 'جہاں ریٹ اچھا ہو وہاں بیچیں',

        'season_rabi': 'ربیع (سردیوں کی) فصل · بوائی اکتوبر تا دسمبر',
        'season_kharif': 'خریف (گرمیوں کی) فصل · بوائی اپریل تا جولائی',
        'season_both': 'بہاریہ یا گرمیوں کی فصل',
    },
}


def g(lang, key, **values):
    table = G.get(lang, G['en'])
    return table.get(key, G['en'][key]).format(**values)


def season(lang, crop):
    return g(lang, 'season_' + SEASON[crop])


def fmt_bags(lang, kg_per_ha):
    n = bags_per_acre(kg_per_ha)
    if n == 0:
        return g(lang, 'no_fert')
    if n == 1:
        return g(lang, 'one_bag')
    return g(lang, 'n_bags', n=f'{n:g}')


def build_guide(lang, farm, prediction, reco, crop_needs, ph_known=False, fert_known=True):
    """Advice cards for one farm. `reco` is the result of recommend() in app.py."""
    crop = farm['Crop']
    crop_name = name(lang, crop) if lang != 'en' else crop.lower()
    pakistan = farm['Country'] == 'Pakistan'
    combos = reco['combos']
    gain = lambda key: maunds_per_acre(combos[key] - prediction) if key in combos else 0
    changes = {i['key']: i for i in reco['items'] if i['change']}
    sections = []

    # --- Soil
    lines = []
    ph = farm['Soil_pH']
    short = 'short_soil'
    if ph_known and ('ph' in changes or not 6.0 <= ph <= 7.5):
        short = 'short_soil_acid' if ph < 6.0 else 'short_soil_alkaline'
    if ph_known:
        if 'ph' in changes or not 6.0 <= ph <= 7.5:
            lines.append(g(lang, 'ph_acid' if ph < 6.0 else 'ph_alkaline', ph=f'{ph:g}'))
        else:
            lines.append(g(lang, 'ph_good', ph=f'{ph:g}'))
    else:
        lines.append(g(lang, 'salt_sign'))
    lines.append(g(lang, 'soil_' + farm['Soil_Type']))
    lines.append(g(lang, 'manure'))
    lines.append(g(lang, 'soil_test'))
    lines.append(g(lang, 'no_burn'))
    sections.append({'key': 'soil', 'title': g(lang, 'title_soil'), 'short': g(lang, short), 'lines': lines, 'gain': gain('ph')})

    # --- Fertilizer (the model's recommended amount, in 50 kg bags per acre)
    lines = []
    current = farm['Fertilizer_kg_per_ha']
    plan_fert = reco['plan'].get('Fertilizer_kg_per_ha', current)
    if 'fert' in changes and plan_fert > current:
        key = 'fert_more' if fert_known else 'fert_more_unknown'
        lines.append(g(lang, key, bags=fmt_bags(lang, plan_fert), cur=fmt_bags(lang, current)))
    elif 'fert' in changes:
        lines.append(g(lang, 'fert_less', bags=fmt_bags(lang, plan_fert)))
    else:
        lines.append(g(lang, 'fert_ok', cur=fmt_bags(lang, current)))
    lines.append(g(lang, 'fert_split_soy' if crop == 'Soybean' else 'fert_split'))
    lines.append(g(lang, 'fert_moist'))
    short = (g(lang, 'short_fert_change', bags=fmt_bags(lang, plan_fert)) if 'fert' in changes
             else g(lang, 'short_fert_ok', cur=fmt_bags(lang, current)))
    sections.append({'key': 'fert', 'title': g(lang, 'title_fert'), 'short': short, 'lines': lines, 'gain': gain('fert'),
                     'bags': bags_per_acre(plan_fert)})

    # --- Water
    lines = []
    if 'irr' in changes:
        lines.append(g(lang, 'irr_add', m=f'{gain("irr"):g}'))
    elif farm['Irrigation_Used'] == 'Yes':
        lines.append(g(lang, 'irr_keep'))
    else:
        lines.append(g(lang, 'irr_none'))
    need = crop_needs[crop]['water']
    if farm['Rainfall_mm'] < need * 0.6:
        lines.append(g(lang, 'rain_low', crop=crop_name))
    elif farm['Rainfall_mm'] > need * 1.6:
        lines.append(g(lang, 'rain_high', crop=crop_name))
    lines.append(g(lang, 'stage_' + crop))
    lines.append(g(lang, 'laser'))
    short = 'short_water_add' if 'irr' in changes else 'short_water_keep' if farm['Irrigation_Used'] == 'Yes' else 'short_water_none'
    sections.append({'key': 'water', 'title': g(lang, 'title_water'), 'short': g(lang, short), 'lines': lines, 'gain': gain('irr')})

    # --- Seed and sowing time
    lines = [g(lang, 'sow_' + crop) if pakistan else g(lang, 'sow_other'), g(lang, 'seed_cert'), g(lang, 'seed_treat')]
    short = g(lang, 'short_sow_' + crop) if pakistan else g(lang, 'short_sow_other')
    sections.append({'key': 'seed', 'title': g(lang, 'title_seed'), 'short': short, 'lines': lines})

    # --- Looking after the crop
    lines = [g(lang, 'weeds'), g(lang, 'pests'), g(lang, 'rotate'), g(lang, 'extension')]
    sections.append({'key': 'care', 'title': g(lang, 'title_care'), 'short': g(lang, 'short_care'), 'lines': lines})

    # --- Where and how to sell
    buyers = g(lang, 'buyers_' + crop) if pakistan else g(lang, 'buyers_other', crop=crop_name)
    cities = [city(lang, c) for c in MARKETS[crop][farm['Region']]] if pakistan else []
    lines = [buyers]
    if cities:
        lines.append(g(lang, 'markets_near', cities=('، ' if lang == 'ur' else ', ').join(cities)))
    lines += [g(lang, 'dry'), g(lang, 'compare'), g(lang, 'store'), g(lang, 'scale')]
    if pakistan:
        lines.append(g(lang, 'loan'))
    sections.append({'key': 'sell', 'title': g(lang, 'title_sell'), 'short': g(lang, 'short_sell'), 'lines': lines,
                     'cities': cities})

    return sections
