"""Text shown by the web app, in English and Urdu.

tr(lang, key, **values) returns the sentence for that language, filled in with the values.
"""

NAMES = {
    'ur': {
        # crops
        'Wheat': 'گندم', 'Maize': 'مکئی', 'Rice': 'چاول', 'Soybean': 'سویابین', 'Cotton': 'کپاس', 'Barley': 'جَو',
        # countries
        'Argentina': 'ارجنٹائن', 'Australia': 'آسٹریلیا', 'Brazil': 'برازیل', 'China': 'چین', 'Egypt': 'مصر',
        'France': 'فرانس', 'India': 'بھارت', 'Nigeria': 'نائجیریا', 'Pakistan': 'پاکستان', 'Turkey': 'ترکی',
        'USA': 'امریکہ', 'Ukraine': 'یوکرین',
        # regions
        'North': 'شمال', 'East': 'مشرق', 'South': 'جنوب', 'West': 'مغرب',
        # soils
        'Loam': 'میرا', 'Clay': 'چکنی', 'Silt': 'بھل والی', 'Sandy': 'ریتلی', 'Peaty': 'دلدلی', 'Chalky': 'چونے والی',
        # weather
        'Sunny': 'دھوپ والا', 'Cloudy': 'ابر آلود', 'Rainy': 'بارش والا',
    },
}


def name(lang, value):
    """Crop, country, region, soil or weather name in the chosen language."""
    return NAMES.get(lang, {}).get(value, value)


TEXT = {
    'en': {
        # recommendations (detailed view)
        'fert_more_title': 'Increase fertilizer to {kg} kg/ha',
        'fert_less_title': 'Reduce fertilizer to {kg} kg/ha',
        'fert_more_detail': 'More than this adds very little.',
        'fert_less_detail': 'Using more barely raises the yield, so you save money.',
        'fert_ok_title': 'Fertilizer amount is about right',
        'fert_ok_detail': '{kg} kg/ha is close to the best for this farm.',
        'irr_start_title': 'Start irrigating',
        'irr_start_detail': 'Rain alone is not enough. Water during dry spells.',
        'irr_keep_title': 'Keep irrigating',
        'irr_keep_detail': 'It is clearly helping your yield.',
        'irr_none_title': 'Irrigation is not needed',
        'irr_none_detail': 'Rainfall already covers what this crop needs.',
        'ph_raise_title': 'Raise soil pH to 6.5',
        'ph_lower_title': 'Lower soil pH to 6.5',
        'ph_raise_detail': 'Spread agricultural lime before planting.',
        'ph_lower_detail': 'Add gypsum, farmyard manure or sulphur.',
        'ph_ok_title': 'Soil pH is in the ideal range',
        'ph_ok_detail': 'pH {ph} suits most crops.',
        # climate tips
        'rain_high': 'Rainfall is well above what {crop} needs (about {mm} mm). Keep fields well drained.',
        'rain_low': 'Rainfall is low for {crop} (it needs about {mm} mm).',
        'rain_low_irr_no': 'Irrigation is important here.',
        'rain_low_irr_yes': 'Keep irrigating during dry spells.',
        'too_hot': 'It is hotter than {crop} prefers (about {temp} °C). Earlier sowing or a heat-tolerant variety can help.',
        'too_cold': 'It is cooler than {crop} prefers (about {temp} °C). Later sowing or a cold-tolerant variety can help.',
        # "why this number?" labels
        'why_rain': 'Rainfall · {mm} mm',
        'why_temp': 'Temperature · {t} °C',
        'why_irr_yes': 'Irrigated',
        'why_irr_no': 'No irrigation',
        'why_fert': 'Fertilizer · {kg} kg/ha',
        'why_ph': 'Soil pH · {ph}',
        'why_soil': '{soil} soil',
        'why_weather': '{w} season',
        'why_region': '{r} region',
        'why_days': '{d} days to harvest',
        'why_past': 'Past yield · {y} t',
        'why_year': 'Season {y}',
    },
    'ur': {
        'fert_more_title': 'کھاد بڑھا کر {kg} کلو فی ہیکٹر کریں',
        'fert_less_title': 'کھاد کم کر کے {kg} کلو فی ہیکٹر کریں',
        'fert_more_detail': 'اس سے زیادہ کھاد سے پیداوار بہت کم بڑھتی ہے۔',
        'fert_less_detail': 'زیادہ کھاد سے پیداوار نہ ہونے کے برابر بڑھتی ہے، اس لیے پیسے بچائیں۔',
        'fert_ok_title': 'کھاد کی مقدار ٹھیک ہے',
        'fert_ok_detail': '{kg} کلو فی ہیکٹر اس فارم کے لیے بہترین کے قریب ہے۔',
        'irr_start_title': 'آبپاشی شروع کریں',
        'irr_start_detail': 'صرف بارش کافی نہیں۔ خشک دنوں میں پانی دیں۔',
        'irr_keep_title': 'آبپاشی جاری رکھیں',
        'irr_keep_detail': 'یہ آپ کی پیداوار بڑھا رہی ہے۔',
        'irr_none_title': 'آبپاشی کی ضرورت نہیں',
        'irr_none_detail': 'بارش اس فصل کی ضرورت پوری کر رہی ہے۔',
        'ph_raise_title': 'مٹی کی پی ایچ 6.5 تک بڑھائیں',
        'ph_lower_title': 'مٹی کی پی ایچ 6.5 تک کم کریں',
        'ph_raise_detail': 'بوائی سے پہلے زرعی چونا ڈالیں۔',
        'ph_lower_detail': 'جپسم، گوبر کی کھاد یا سلفر ڈالیں۔',
        'ph_ok_title': 'مٹی کی پی ایچ بالکل ٹھیک ہے',
        'ph_ok_detail': 'پی ایچ {ph} زیادہ تر فصلوں کے لیے اچھی ہے۔',
        'rain_high': '{crop} کی ضرورت (تقریباً {mm} ملی میٹر) سے بہت زیادہ بارش ہے۔ کھیت سے پانی نکلنے کا راستہ رکھیں۔',
        'rain_low': '{crop} کے لیے بارش کم ہے (اسے تقریباً {mm} ملی میٹر چاہیے)۔',
        'rain_low_irr_no': 'یہاں آبپاشی بہت ضروری ہے۔',
        'rain_low_irr_yes': 'خشک دنوں میں پانی دیتے رہیں۔',
        'too_hot': 'یہاں {crop} کی پسند (تقریباً {temp} °C) سے زیادہ گرمی ہے۔ جلدی بوائی یا گرمی برداشت کرنے والی قسم مدد کر سکتی ہے۔',
        'too_cold': 'یہاں {crop} کی پسند (تقریباً {temp} °C) سے زیادہ ٹھنڈ ہے۔ دیر سے بوائی یا ٹھنڈ برداشت کرنے والی قسم مدد کر سکتی ہے۔',
        'why_rain': 'بارش · {mm} ملی میٹر',
        'why_temp': 'درجہ حرارت · {t} °C',
        'why_irr_yes': 'آبپاشی ہوتی ہے',
        'why_irr_no': 'آبپاشی نہیں',
        'why_fert': 'کھاد · {kg} کلو فی ہیکٹر',
        'why_ph': 'مٹی کی پی ایچ · {ph}',
        'why_soil': '{soil} مٹی',
        'why_weather': '{w} موسم',
        'why_region': '{r} علاقہ',
        'why_days': 'کٹائی تک {d} دن',
        'why_past': 'پچھلی پیداوار · {y} ٹن',
        'why_year': 'سال {y}',
    },
}


def tr(lang, key, **values):
    table = TEXT.get(lang, TEXT['en'])
    return table.get(key, TEXT['en'][key]).format(**values)
