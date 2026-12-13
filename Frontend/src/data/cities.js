export const US_CITIES = [
  {
    id: 'new-york',
    name: 'New York',
    state: 'NY',
    coordinates: [
      [-74.017, 40.705],
      [-74.003, 40.705],
      [-74.003, 40.718],
      [-74.017, 40.718],
      [-74.017, 40.705],
    ],
  },
  {
    id: 'phoenix',
    name: 'Phoenix',
    state: 'AZ',
    coordinates: [
      [-112.085, 33.442],
      [-112.065, 33.442],
      [-112.065, 33.458],
      [-112.085, 33.458],
      [-112.085, 33.442],
    ],
  },
  {
    id: 'las-vegas',
    name: 'Las Vegas',
    state: 'NV',
    coordinates: [
      [-115.155, 36.162],
      [-115.135, 36.162],
      [-115.135, 36.178],
      [-115.155, 36.178],
      [-115.155, 36.162],
    ],
  },
  {
    id: 'los-angeles',
    name: 'Los Angeles',
    state: 'CA',
    coordinates: [
      [-118.26, 34.042],
      [-118.24, 34.042],
      [-118.24, 34.058],
      [-118.26, 34.058],
      [-118.26, 34.042],
    ],
  },
  {
    id: 'chicago',
    name: 'Chicago',
    state: 'IL',
    coordinates: [
      [-87.64, 41.875],
      [-87.62, 41.875],
      [-87.62, 41.89],
      [-87.64, 41.89],
      [-87.64, 41.875],
    ],
  },
];

export const getCityById = (cityId) =>
  US_CITIES.find((city) => city.id === cityId) || US_CITIES[0];

/**
 * Builds a heatmap request payload matching the backend / FortyGuard contract.
 */
export const buildHeatmapPayload = ({ city, date, time }) => ({
  polygon_aoi: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [city.coordinates],
        },
      },
    ],
  },
  date_time: {
    start_date: date,
    start_time: time,
    filter_type: 1,
  },
  granularity: 100,
});
