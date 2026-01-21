<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import citiesDistrictsData from './data/cities-districts.json'

const apiKey = 'CWA-94D4539F-478B-4D57-B1CE-7EC55A483752'

// 縣市資料
const cities = [
  { name: '新北市', code: '071' }, // 放在第一個方便測試
  { name: '宜蘭縣', code: '001' }, { name: '桃園市', code: '005' },
  { name: '新竹縣', code: '009' }, { name: '苗栗縣', code: '013' },
  { name: '彰化縣', code: '017' }, { name: '南投縣', code: '021' },
  { name: '雲林縣', code: '025' }, { name: '嘉義縣', code: '029' },
  { name: '屏東縣', code: '033' }, { name: '台東縣', code: '037' },
  { name: '花蓮縣', code: '041' }, { name: '澎湖縣', code: '045' },
  { name: '基隆市', code: '049' }, { name: '新竹市', code: '053' },
  { name: '嘉義市', code: '057' }, { name: '台北市', code: '061' },
  { name: '高雄市', code: '065' }, { name: '台中市', code: '073' },
  { name: '台南市', code: '077' }, { name: '連江縣', code: '081' },
  { name: '金門縣', code: '085' }
]

// 狀態管理
const selectedCity = ref('071')
const selectedLocation = ref('')
const selectedElement = ref('平均溫度') // 預設改為中文，對齊 API
const selectedDateIndex = ref(0)
const availableDistricts = ref([])
const currentLocationData = ref(null)
const loading = ref(false)
const error = ref(null)

const currentCityName = computed(() => cities.find(c => c.code === selectedCity.value)?.name || '未知')

// 1. 修正：Element Value 必須完全對齊 API 回傳的 ElementName 中文字串
const weatherElements = [
  { value: '平均溫度', label: '平均溫度', icon: '🌡️', unit: '°C' },
  { value: '最高溫度', label: '最高溫度', icon: '🔥', unit: '°C' },
  { value: '最低溫度', label: '最低溫度', icon: '❄️', unit: '°C' },
  { value: '最高體感溫度', label: '體感溫度', icon: '🏃', unit: '°C' },
  { value: '12小時降雨機率', label: '降雨機率', icon: '🌧️', unit: '%' },
  { value: '平均相對濕度', label: '相對濕度', icon: '💧', unit: '%' },
  { value: '風速', label: '風速', icon: '💨', unit: 'm/s' },
  { value: '風向', label: '風向', icon: '🧭', unit: '' },
  { value: '天氣預報綜合描述', label: '天氣現象', icon: '🌤️', unit: '' }
]

const currentElement = computed(() => weatherElements.find(el => el.value === selectedElement.value) || weatherElements[0])

// 2. 修正：getWeatherData 邏輯，處理 API 特有的 Key
const getWeatherData = (location, elementName = null, dateIndex = null) => {
  if (!location) return { value: '無資料', unit: '' };

  const targetElement = elementName || selectedElement.value;
  const targetDateIndex = dateIndex !== null ? dateIndex : selectedDateIndex.value;

  // 尋找對應的 WeatherElement
  const element = (location.WeatherElement || []).find(el => el.ElementName === targetElement);
  if (!element || !element.Time[targetDateIndex]) return { value: '無資料', unit: '' };

  const valObj = element.Time[targetDateIndex].ElementValue[0];

  // 氣象署 API 的數值 Key 會隨要素改變，這裡做動態對應
  const keyMap = {
    '平均溫度': 'Temperature',
    '最高溫度': 'MaxTemperature',
    '最低溫度': 'MinTemperature',
    '平均相對濕度': 'RelativeHumidity',
    '最高體感溫度': 'MaxApparentTemperature',
    '12小時降雨機率': 'ProbabilityOfPrecipitation',
    '風速': 'WindSpeed',
    '風向': 'WindDirection',
    '天氣預報綜合描述': 'WeatherDescription'
  };

  const dataKey = keyMap[targetElement];
  const value = valObj[dataKey] || valObj.value || valObj.Value || '無資料';

  // 找出該要素對應的單位
  const unit = weatherElements.find(el => el.value === targetElement)?.unit || '';

  return { value, unit };
};

// 3. 處理 API 請求 (保持原邏輯，但精簡化)
const fetchLocationWeather = async (cityCode, districtName) => {
  if (!cityCode || !districtName) return;
  loading.value = true;
  error.value = null;

  try {
    const url = `https://opendata.cwa.gov.tw/api/v1/rest/datastore/F-D0047-${cityCode}?Authorization=${apiKey}`;
    const response = await fetch(url);
    const data = await response.json();

    const locations = data.records.Locations[0].Location;
    const target = locations.find(loc => loc.LocationName === districtName);

    if (target) {
      currentLocationData.value = target;
    } else {
      error.value = '找不到該區資料';
    }
  } catch (err) {
    error.value = '資料載入失敗';
  } finally {
    loading.value = false;
  }
};

// 輔助函式與監聽
const availableDates = computed(() => {
  if (!currentLocationData.value) return []
  
  // 取得第一個要素的時間陣列
  const firstElement = currentLocationData.value.WeatherElement || currentLocationData.value.weatherElement || []
  if (firstElement.length === 0) return []
  
  const timeArray = firstElement[0].Time || firstElement[0].time || []
  
  return timeArray.map((timeItem, index) => {
    const startTime = timeItem.StartTime || timeItem.startTime || ''
    const date = new Date(startTime)
    const hours = date.getHours()
    
    // 判斷時段
    let period = ''
    if (hours >= 6 && hours < 18) {
      period = 'AM'
    } else {
      period = 'PM'
    }

    // 格式化日期標籤
    const month = date.getMonth() + 1
    const day = date.getDate()
    const dayName = ['日', '一', '二', '三', '四', '五', '六'][date.getDay()]
    
    return {
      index,
      label: `${month}/${day} (${dayName}) - ${period}`,
      startTime,
      hours
    }
  })
})

const loadDistrictsFromJSON = (cityCode) => {
  const cityData = citiesDistrictsData[cityCode];
  if (cityData) {
    availableDistricts.value = cityData.districts;
    selectedLocation.value = cityData.districts[0];
    fetchLocationWeather(cityCode, cityData.districts[0]);
  }
};

watch(selectedCity, (val) => loadDistrictsFromJSON(val));
watch(selectedLocation, (val) => fetchLocationWeather(selectedCity.value, val));

onMounted(() => loadDistrictsFromJSON(selectedCity.value));

const getAllWeatherData = (location) => {
  return weatherElements.map(el => ({ ...el, ...getWeatherData(location, el.value) }));
};

const formatWindDirection = (val) => val; // 暫時回傳原值
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-blue-50 via-blue-100 to-cyan-50">
    <!-- Header -->
    <header class="bg-white/80 backdrop-blur-sm shadow-lg sticky top-0 z-50 border-b border-blue-200">
      <div class="container mx-auto px-4 py-6">
        <h1
          class="text-3xl md:text-4xl font-bold text-center bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent mb-2">
          🌤️ 台灣全區天氣即時查詢系統
        </h1>
        <p class="text-center text-gray-600 text-sm md:text-base">
          目前位置：<span class="font-semibold text-blue-600">{{ currentCityName }}</span>
          <span v-if="selectedLocation" class="mx-2">/</span>
          <span v-if="selectedLocation" class="font-semibold text-cyan-600">{{ selectedLocation }}</span>
        </p>
      </div>
    </header>

    <!-- Control Panel -->
    <div class="container mx-auto px-4 py-6">
      <div class="bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-6 mb-6 border border-blue-100">
        <div class="flex flex-col gap-4">
          <!-- 第一行：縣市和行政區選擇 -->
          <div class="flex flex-col lg:flex-row gap-4">
            <!-- 縣市選擇 -->
            <div class="flex-1">
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                📍 選擇縣市
              </label>
              <select v-model="selectedCity"
                class="w-full px-4 py-3 rounded-lg border-2 border-blue-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-200 transition-all duration-200 bg-white text-gray-800 font-medium shadow-sm hover:border-blue-300 cursor-pointer"
                :disabled="loading">
                <option v-for="city in cities" :key="city.code" :value="city.code">
                  {{ city.name }}
                </option>
              </select>
            </div>

            <!-- 行政區選擇 -->
            <div class="flex-1">
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                🗺️ 選擇行政區
              </label>
              <select v-model="selectedLocation"
                class="w-full px-4 py-3 rounded-lg border-2 border-blue-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-200 transition-all duration-200 bg-white text-gray-800 font-medium shadow-sm hover:border-blue-300 cursor-pointer"
                :disabled="loading || availableDistricts.length === 0">
                <option value="" disabled>請選擇行政區</option>
                <option v-for="district in availableDistricts" :key="district" :value="district">
                  {{ district }}
                </option>
              </select>
            </div>

            <!-- 日期選擇 -->
            <div class="flex-1" v-if="availableDates.length > 0">
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                📅 選擇日期
              </label>
              <select v-model="selectedDateIndex"
                class="w-full px-4 py-3 rounded-lg border-2 border-blue-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-200 transition-all duration-200 bg-white text-gray-800 font-medium shadow-sm hover:border-blue-300 cursor-pointer"
                :disabled="loading">
                <option v-for="(date, index) in availableDates" :key="index" :value="index">
                  {{ date.label }}
                </option>
              </select>
            </div>
          </div>

          <!-- 第二行：天氣要素切換 -->
          <div>
            <label class="block text-sm font-semibold text-gray-700 mb-2">
              📊 顯示要素
            </label>
            <div class="flex gap-2 overflow-x-auto pb-2">
              <button v-for="element in weatherElements" :key="element.value" @click="selectedElement = element.value"
                :class="[
                  'px-4 py-2 rounded-lg font-medium transition-all duration-200 whitespace-nowrap shadow-sm',
                  selectedElement === element.value
                    ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-lg scale-105'
                    : 'bg-white text-gray-700 border-2 border-blue-200 hover:border-blue-400 hover:shadow-md'
                ]">
                <span class="mr-1">{{ element.icon }}</span>
                {{ element.label }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="flex flex-col items-center justify-center py-20">
        <div class="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-500 mb-4"></div>
        <p class="text-gray-600 font-medium">載入天氣資料中...</p>
      </div>

      <!-- Error State -->
      <div v-else-if="error && !currentLocationData"
        class="bg-red-50 border-2 border-red-200 rounded-2xl shadow-xl p-8 text-center">
        <div class="text-5xl mb-4">⚠️</div>
        <h3 class="text-xl font-semibold text-red-700 mb-2">載入失敗</h3>
        <p class="text-red-600 mb-4">{{ error }}</p>
        <button @click="fetchLocationWeather(selectedCity, selectedLocation)"
          class="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors" v-if="selectedLocation">
          重新載入
        </button>
      </div>

      <!-- 顯示選中行政區的天氣資料 -->
      <div v-else-if="!loading && selectedLocation && currentLocationData" class="space-y-6">
        <!-- 主要天氣資訊卡片 -->
        <div class="bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-8 border border-blue-100">
          <div class="flex items-center justify-between mb-6">
            <div>
              <h2 class="text-3xl font-bold text-gray-800 mb-1">{{ selectedLocation }}</h2>
              <p class="text-gray-600">{{ currentCityName }}</p>
              <p class="text-sm text-gray-500 mt-1" v-if="availableDates[selectedDateIndex]">
                {{ availableDates[selectedDateIndex].label }}
                <span v-if="availableDates[selectedDateIndex].startTime">
                  ({{ new Date(availableDates[selectedDateIndex].startTime).toLocaleString('zh-TW', {
                    month: '2-digit',
                    day: '2-digit', hour: '2-digit', minute: '2-digit' }) }})
                </span>
              </p>
            </div>
            <span class="text-5xl">{{ currentElement.icon }}</span>
          </div>

          <div class="border-t border-blue-100 pt-6">
            <div class="text-sm text-gray-500 mb-2">{{ currentElement.label }}</div>
            <div
              class="text-5xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent mb-2">
              <span v-if="selectedElement === 'WD'">
                {{ formatWindDirection(getWeatherData(currentLocationData).value) }}
              </span>
              <span v-else>
                {{ getWeatherData(currentLocationData).value }}
              </span>
              <span class="text-2xl text-gray-600 ml-2">{{ getWeatherData(currentLocationData).unit }}</span>
            </div>
          </div>
        </div>

        <!-- 所有天氣要素卡片網格 -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <div v-for="weather in getAllWeatherData(currentLocationData)" :key="weather.elementCode || weather.value"
            class="bg-white/90 backdrop-blur-sm rounded-xl shadow-lg p-6 border border-blue-100 hover:shadow-2xl hover:scale-105 transition-all duration-300 transform hover:-translate-y-1 cursor-pointer"
            >
            <div class="flex items-start justify-between mb-3">
              <h3 class="text-sm font-semibold text-gray-600">{{ weather.label }}</h3>
              <span class="text-2xl">{{ weather.icon }}</span>
            </div>
            <div class="text-2xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
              <span v-if="weather.elementCode === 'WD' && weather.value && typeof weather.value === 'string'">
                {{ formatWindDirection(weather.value) }}
              </span>
              <span
                v-else-if="weather.value && typeof weather.value === 'string' && (weather.value.match(/^(N|S|E|W|NE|NW|SE|SW|NNE|NNW|SSE|SSW|ENE|ESE|WNW|WSW)$/i))">
                {{ formatWindDirection(weather.value) }}
              </span>
              <span v-else>
                {{ weather.value }}
              </span>
              <span class="text-sm text-gray-600 ml-1">{{ weather.unit }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Initial State -->
      <div v-else-if="!loading && !error && availableDistricts.length === 0"
        class="bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-12 text-center border border-blue-100">
        <div class="text-6xl mb-4">🌤️</div>
        <h3 class="text-xl font-semibold text-gray-700 mb-2">等待載入資料</h3>
        <p class="text-gray-500">請選擇縣市以載入行政區資料</p>
      </div>

      <!-- No Location Selected -->
      <div v-else-if="!loading && !error && availableDistricts.length > 0 && !selectedLocation"
        class="bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-12 text-center border border-blue-100">
        <div class="text-6xl mb-4">🗺️</div>
        <h3 class="text-xl font-semibold text-gray-700 mb-2">請選擇行政區</h3>
        <p class="text-gray-500">從上方下拉選單中選擇一個行政區以查看天氣資訊</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 自訂滾動條樣式 */
.overflow-x-auto::-webkit-scrollbar {
  height: 6px;
}

.overflow-x-auto::-webkit-scrollbar-track {
  background: #e5e7eb;
  border-radius: 3px;
}

.overflow-x-auto::-webkit-scrollbar-thumb {
  background: #3b82f6;
  border-radius: 3px;
}

.overflow-x-auto::-webkit-scrollbar-thumb:hover {
  background: #2563eb;
}
</style>