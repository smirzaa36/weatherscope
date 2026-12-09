
const form = document.getElementById("weatherForm");
const cityInput = document.getElementById("cityInput");
const message = document.getElementById("message");
const searchBtn = document.getElementById("searchBtn");

let currentUnit = "C";
let currentLocation = null;
let weatherData = null;


// STARTUP

document.addEventListener("DOMContentLoaded", function() {
    loadTheme();
    displayRecentCities();
    displayFavoriteCity();
});


// CITY SEARCH

form.addEventListener("submit", function(event) {
    event.preventDefault();
    searchCity(cityInput.value.trim());
});


async function searchCity(city) {

    if (!city) {
        message.textContent = "Please enter a city name.";
        return;
    }

    setLoading(true, "Finding your city...");

    try {

        const url =
            "https://geocoding-api.open-meteo.com/v1/search?name=" +
            encodeURIComponent(city) +
            "&count=1&language=en&format=json";

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("City search failed.");
        }

        const result = await response.json();

        if (!result.results || result.results.length === 0) {
            message.textContent =
                "Oops! City not found. Try another name.";

            setLoading(false);
            return;
        }

        const place = result.results[0];

        const location = {
            name: place.name,
            country: place.country || "",
            latitude: place.latitude,
            longitude: place.longitude
        };

        saveRecentCity(place.name);

        await getWeather(location);

    } catch (error) {

        message.textContent =
            "Something went wrong. Please check your internet.";

        console.error(error);

    } finally {

        setLoading(false);

    }

}


// WEATHER API

async function getWeather(location) {

    currentLocation = location;

    message.textContent = "Making your forecast lovely...";

    try {

        const url =
            "https://api.open-meteo.com/v1/forecast" +
            "?latitude=" + location.latitude +
            "&longitude=" + location.longitude +
            "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,precipitation,cloud_cover,pressure_msl" +
            "&hourly=temperature_2m,precipitation_probability,weather_code" +
            "&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max" +
            "&forecast_days=7" +
            "&timezone=auto";

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Weather data could not be loaded.");
        }

        weatherData = await response.json();

        displayCurrentWeather();
        displayHourlyForecast();
        displayDailyForecast();
        updateFavoriteButton();

        document.getElementById("currentCard").classList.remove("hidden");
        document.getElementById("hourlySection").classList.remove("hidden");
        document.getElementById("dailySection").classList.remove("hidden");

        message.textContent = "Your weather is ready! ♡";

    } catch (error) {

        message.textContent =
            "Weather unavailable. Please try again later.";

        console.error(error);

    }

}


// CURRENT WEATHER

function displayCurrentWeather() {

    const current = weatherData.current;
    const daily = weatherData.daily;

    document.getElementById("cityName").textContent =
        currentLocation.name;

    document.getElementById("countryName").textContent =
        currentLocation.country || "Your location";

    document.getElementById("dateText").textContent =
        formatDate(current.time);

    document.getElementById("temperature").textContent =
        formatTemperature(current.temperature_2m);

    document.getElementById("feelsLike").textContent =
        "Feels like " +
        formatTemperature(current.apparent_temperature);

    document.getElementById("humidity").textContent =
        current.relative_humidity_2m + "%";

    document.getElementById("wind").textContent =
        current.wind_speed_10m + " km/h";

    document.getElementById("cloudCover").textContent =
        current.cloud_cover + "%";

    document.getElementById("pressure").textContent =
        Math.round(current.pressure_msl) + " hPa";

    document.getElementById("uvIndex").textContent =
        daily.uv_index_max[0];

    document.getElementById("sunrise").textContent =
        formatTime(daily.sunrise[0]);

    document.getElementById("sunset").textContent =
        formatTime(daily.sunset[0]);

    const hourIndex = findCurrentHour(
        weatherData.hourly.time,
        current.time
    );

    let rain = 0;

    if (hourIndex >= 0) {
        rain =
            weatherData.hourly.precipitation_probability[hourIndex] || 0;
    }

    document.getElementById("rainChance").textContent =
        rain + "%";

    const weather = getWeatherInfo(current.weather_code);

    document.getElementById("condition").textContent =
        weather.description;

    document.getElementById("weatherIcon").textContent =
        weather.icon;

    document.getElementById("weatherAdvice").textContent =
        getWeatherAdvice(current.weather_code, current.temperature_2m);

}


// HOURLY FORECAST

function displayHourlyForecast() {

    const container = document.getElementById("hourlyForecast");

    container.innerHTML = "";

    const hourly = weatherData.hourly;

    let start = findCurrentHour(
        hourly.time,
        weatherData.current.time
    );

    if (start < 0) {
        start = 0;
    }

    for (let i = start; i < start + 8; i++) {

        if (i >= hourly.time.length) {
            break;
        }

        const weather = getWeatherInfo(hourly.weather_code[i]);

        const time = hourly.time[i].substring(11, 16);

        const rain =
            hourly.precipitation_probability[i] || 0;

        const card = document.createElement("div");

        card.className = "hour-card";

        card.innerHTML = `
            <p>${time}</p>
            <div class="hour-icon">${weather.icon}</div>
            <h3>${formatTemperature(hourly.temperature_2m[i])}</h3>
            <p class="rain-small">☔ ${rain}%</p>
        `;

        container.appendChild(card);

    }

}


// DAILY FORECAST

function displayDailyForecast() {

    const container = document.getElementById("dailyForecast");

    container.innerHTML = "";

    const daily = weatherData.daily;

    for (let i = 0; i < daily.time.length; i++) {

        const date = new Date(daily.time[i] + "T12:00:00");

        const dayName = i === 0
            ? "Today"
            : date.toLocaleDateString("en-US", {
                weekday: "short"
            });

        const weather = getWeatherInfo(daily.weather_code[i]);

        const max = formatTemperature(daily.temperature_2m_max[i]);
        const min = formatTemperature(daily.temperature_2m_min[i]);

        const rain =
            daily.precipitation_probability_max[i] || 0;

        const card = document.createElement("div");

        card.className = "day-card";

        card.innerHTML = `
            <div class="day-name">${dayName}</div>
            <div class="day-icon">${weather.icon}</div>
            <div class="day-temperature">
                ${max} <span>/ ${min}</span>
            </div>
            <div class="day-rain">☔ ${rain}%</div>
        `;

        container.appendChild(card);

    }

}


// WEATHER CODES

function getWeatherInfo(code) {

    if (code === 0) {
        return {
            description: "Clear sky",
            icon: "☀️"
        };
    }

    if (code === 1) {
        return {
            description: "Mostly clear",
            icon: "🌤️"
        };
    }

    if (code === 2) {
        return {
            description: "Partly cloudy",
            icon: "⛅"
        };
    }

    if (code === 3) {
        return {
            description: "Overcast",
            icon: "☁️"
        };
    }

    if (code === 45 || code === 48) {
        return {
            description: "Foggy",
            icon: "🌫️"
        };
    }

    if (code >= 51 && code <= 57) {
        return {
            description: "Drizzle",
            icon: "🌦️"
        };
    }

    if (code >= 61 && code <= 67) {
        return {
            description: "Rain",
            icon: "🌧️"
        };
    }

    if (code >= 71 && code <= 77) {
        return {
            description: "Snow",
            icon: "❄️"
        };
    }

    if (code >= 80 && code <= 82) {
        return {
            description: "Rain showers",
            icon: "🌧️"
        };
    }

    if (code === 85 || code === 86) {
        return {
            description: "Snow showers",
            icon: "🌨️"
        };
    }

    if (code === 95 || code === 96 || code === 99) {
        return {
            description: "Thunderstorm",
            icon: "⛈️"
        };
    }

    return {
        description: "Beautiful weather",
        icon: "🌈"
    };

}


// WEATHER ADVICE

function getWeatherAdvice(code, temperature) {

    if (code >= 61 && code <= 99) {
        return "Don't forget your umbrella! ☔";
    }

    if (temperature >= 35) {
        return "Stay hydrated and keep cool! 🧊";
    }

    if (temperature <= 10) {
        return "A cosy sweater kind of day! 🧣";
    }

    if (code === 0 || code === 1) {
        return "A lovely day to enjoy some sunshine! ☀️";
    }

    return "Have a beautiful day ahead! 🌸";

}


// TEMPERATURE UNIT

function formatTemperature(celsius) {

    let value = celsius;

    if (currentUnit === "F") {
        value = celsius * 9 / 5 + 32;
    }

    return Math.round(value) + "°" + currentUnit;

}


document.getElementById("unitBtn").addEventListener("click", function() {

    currentUnit = currentUnit === "C" ? "F" : "C";

    this.textContent = currentUnit === "C" ? "°C" : "°F";

    if (weatherData) {
        displayCurrentWeather();
        displayHourlyForecast();
        displayDailyForecast();
    }

});


// CURRENT HOUR

function findCurrentHour(times, currentTime) {

    return times.findIndex(function(time) {
        return time >= currentTime;
    });

}


// DATE AND TIME

function formatDate(dateString) {

    const date = new Date(dateString);

    return date.toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric"
    });

}


function formatTime(timeString) {

    if (!timeString) {
        return "--:--";
    }

    return timeString.substring(11, 16);

}


// RECENT SEARCHES

function saveRecentCity(city) {

    let recent = JSON.parse(
        localStorage.getItem("recentCities") || "[]"
    );

    recent = recent.filter(function(item) {
        return item.toLowerCase() !== city.toLowerCase();
    });

    recent.unshift(city);

    recent = recent.slice(0, 5);

    localStorage.setItem(
        "recentCities",
        JSON.stringify(recent)
    );

    displayRecentCities();

}


function displayRecentCities() {

    const container = document.getElementById("recentCities");

    container.innerHTML = "";

    const recent = JSON.parse(
        localStorage.getItem("recentCities") || "[]"
    );

    recent.forEach(function(city) {

        const button = document.createElement("button");

        button.className = "recent-chip";
        button.textContent = city;

        button.addEventListener("click", function() {
            searchCity(city);
        });

        container.appendChild(button);

    });

}


// FAVOURITE CITY

document.getElementById("favoriteBtn").addEventListener("click", function() {

    if (!currentLocation) {
        return;
    }

    const saved = JSON.parse(
        localStorage.getItem("favoriteCity") || "null"
    );

    if (saved && saved.name === currentLocation.name) {

        localStorage.removeItem("favoriteCity");

        message.textContent = "Favourite removed.";

    } else {

        localStorage.setItem(
            "favoriteCity",
            JSON.stringify(currentLocation)
        );

        message.textContent = "Your city is saved! ♡";

    }

    updateFavoriteButton();
    displayFavoriteCity();

});


function updateFavoriteButton() {

    const button = document.getElementById("favoriteBtn");

    const saved = JSON.parse(
        localStorage.getItem("favoriteCity") || "null"
    );

    if (saved && saved.name === currentLocation.name) {

        button.classList.add("active");
        button.textContent = "♥";

    } else {

        button.classList.remove("active");
        button.textContent = "♡";

    }

}


function displayFavoriteCity() {

    const saved = JSON.parse(
        localStorage.getItem("favoriteCity") || "null"
    );

    const section = document.getElementById("favoriteSection");
    const container = document.getElementById("favoriteCityDisplay");

    container.innerHTML = "";

    if (!saved) {
        section.classList.add("hidden");
        return;
    }

    section.classList.remove("hidden");

    const card = document.createElement("div");

    card.className = "favorite-city-card";

    card.innerHTML = `
        <div>
            <strong>${saved.name}</strong>
            <p>${saved.country}</p>
        </div>
        <button id="openFavorite">View weather</button>
    `;

    container.appendChild(card);

    document.getElementById("openFavorite").addEventListener("click", function() {
        getWeather(saved);
    });

}


// LOCATION

document.getElementById("locationBtn").addEventListener("click", function() {

    if (!navigator.geolocation) {

        message.textContent =
            "Location is not supported by your browser.";

        return;

    }

    message.textContent = "Finding your location...";

    navigator.geolocation.getCurrentPosition(

        function(position) {

            const location = {
                name: "My Location",
                country: "",
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            };

            getWeather(location);

        },

        function() {

            message.textContent =
                "Location permission denied. Search a city instead.";

        }

    );

});


// THEME SWITCH

document.getElementById("themeBtn").addEventListener("click", function() {

    document.body.classList.toggle("dark");

    const dark = document.body.classList.contains("dark");

    this.textContent = dark ? "☀️" : "🌙";

    localStorage.setItem("weatherTheme", dark ? "dark" : "light");

});


function loadTheme() {

    const savedTheme = localStorage.getItem("weatherTheme");

    if (savedTheme === "dark") {

        document.body.classList.add("dark");

        document.getElementById("themeBtn").textContent = "☀️";

    }

}


// LOADING BUTTON

function setLoading(loading, text) {

    searchBtn.disabled = loading;

    searchBtn.textContent = loading ? "Please wait..." : "Find weather";

    if (text) {
        message.textContent = text;
    }

}
