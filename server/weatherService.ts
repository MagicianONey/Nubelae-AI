export interface WeatherForecastDay {
  date: string;
  condition: string;
  maxTempC: number;
  minTempC: number;
  maxTempF: number;
  minTempF: number;
  rainChancePercent: number | null;
}

export interface WeatherResult {
  ok: true;
  location: string;
  country: string;
  timezone: string;
  observedAt: string;
  current: {
    condition: string;
    tempC: number;
    tempF: number;
    feelsLikeC: number;
    feelsLikeF: number;
    humidityPercent: number;
    precipitationMm: number;
    windKmh: number;
  };
  forecast: WeatherForecastDay[];
}

export interface WeatherErrorResult {
  ok: false;
  error: string;
}

function cToF(celsius: number): number {
  return Math.round(((celsius * 9) / 5 + 32) * 10) / 10;
}

function describeWmoCode(code: number): string {
  const map: Record<number, string> = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    56: 'Light freezing drizzle',
    57: 'Dense freezing drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    66: 'Light freezing rain',
    67: 'Heavy freezing rain',
    71: 'Slight snow fall',
    73: 'Moderate snow fall',
    75: 'Heavy snow fall',
    77: 'Snow grains',
    80: 'Slight rain showers',
    81: 'Moderate rain showers',
    82: 'Violent rain showers',
    85: 'Slight snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with slight hail',
    99: 'Thunderstorm with heavy hail',
  };
  return map[code] ?? 'Variable conditions';
}

export async function fetchLiveWeather(rawCity: string): Promise<WeatherResult | WeatherErrorResult> {
  const city = rawCity.trim().slice(0, 120);
  if (!city) {
    return {
      ok: false,
      error: 'No city name was provided. Ask the user which city or location they want the weather for.',
    };
  }

  try {
    const geoParams = new URLSearchParams({
      name: city,
      count: '1',
      language: 'en',
      format: 'json',
    });
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?${geoParams.toString()}`;
    const geoRes = await fetch(geoUrl, { signal: AbortSignal.timeout(6000) });
    if (!geoRes.ok) {
      return {
        ok: false,
        error: `Weather location lookup failed with status ${geoRes.status}.`,
      };
    }

    const geoData = (await geoRes.json()) as {
      results?: Array<{
        name: string;
        country?: string;
        admin1?: string;
        latitude: number;
        longitude: number;
        timezone?: string;
      }>;
    };

    const place = geoData.results?.[0];
    if (!place) {
      return {
        ok: false,
        error: `Could not find a location matching "${city}". Ask the user to verify or provide a nearby major city.`,
      };
    }

    const forecastParams = new URLSearchParams({
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      current:
        'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
      daily:
        'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'auto',
      forecast_days: '7',
    });

    const forecastUrl = `https://api.open-meteo.com/v1/forecast?${forecastParams.toString()}`;
    const weatherRes = await fetch(forecastUrl, { signal: AbortSignal.timeout(6000) });
    if (!weatherRes.ok) {
      return {
        ok: false,
        error: `Weather forecast service returned status ${weatherRes.status}.`,
      };
    }

    const weatherData = (await weatherRes.json()) as {
      timezone?: string;
      current?: {
        time: string;
        temperature_2m: number;
        apparent_temperature: number;
        relative_humidity_2m: number;
        precipitation: number;
        weather_code: number;
        wind_speed_10m: number;
      };
      daily?: {
        time: string[];
        weather_code: number[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_probability_max?: Array<number | null>;
      };
    };

    if (!weatherData.current || !weatherData.daily) {
      return {
        ok: false,
        error: 'Weather service returned incomplete forecast data.',
      };
    }

    const c = weatherData.current;
    const d = weatherData.daily;
    const forecast: WeatherForecastDay[] = d.time.map((dateStr, idx) => {
      const maxC = Math.round(d.temperature_2m_max[idx] * 10) / 10;
      const minC = Math.round(d.temperature_2m_min[idx] * 10) / 10;
      return {
        date: dateStr,
        condition: describeWmoCode(d.weather_code[idx]),
        maxTempC: maxC,
        minTempC: minC,
        maxTempF: cToF(maxC),
        minTempF: cToF(minC),
        rainChancePercent: d.precipitation_probability_max?.[idx] ?? null,
      };
    });

    const locationLabel = [place.name, place.admin1].filter(Boolean).join(', ');

    return {
      ok: true,
      location: locationLabel || place.name,
      country: place.country || '',
      timezone: weatherData.timezone || place.timezone || 'UTC',
      observedAt: c.time,
      current: {
        condition: describeWmoCode(c.weather_code),
        tempC: Math.round(c.temperature_2m * 10) / 10,
        tempF: cToF(c.temperature_2m),
        feelsLikeC: Math.round(c.apparent_temperature * 10) / 10,
        feelsLikeF: cToF(c.apparent_temperature),
        humidityPercent: Math.round(c.relative_humidity_2m),
        precipitationMm: Math.round(c.precipitation * 10) / 10,
        windKmh: Math.round(c.wind_speed_10m * 10) / 10,
      },
      forecast,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Weather service request failed: ${err.message}`
          : 'Weather service is temporarily unavailable.',
    };
  }
}
