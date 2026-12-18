// The free OpenStreetMap services suit a small pilot only. To change provider, edit these two and add the
// search address to connect-src in infrastructure/Caddyfile.
export const MAP_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const MAP_CREDIT = '© OpenStreetMap contributors'
export const PLACE_SEARCH = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=in&q='
export const PLACE_NAME = 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&addressdetails=1'
