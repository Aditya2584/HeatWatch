import { MapPin } from 'lucide-react';
import { US_CITIES } from '../data/cities.js';

export function LocationSelector({ selectedCityId, onChange, disabled = false }) {
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="city-selector" className="sr-only">
        Select US City
      </label>
      <div className="relative flex items-center">
        <MapPin className="pointer-events-none absolute left-3 h-4 w-4 text-cyan-400" />
        <select
          id="city-selector"
          value={selectedCityId}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="appearance-none rounded-lg border border-slate-700/80 bg-slate-900 py-2 pl-9 pr-8 text-sm font-medium text-slate-100 transition-colors hover:border-cyan-500/60 focus:border-cyan-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {US_CITIES.map((city) => (
            <option key={city.id} value={city.id}>
              {city.name}, {city.state}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default LocationSelector;
