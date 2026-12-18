import type { TourStep } from './Tour'

// Icons are 24x24 outline paths, the same style as the rest of the app. Every line says only what the app really does.
const PIN = 'M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z'
const SEARCH = 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4'
const CLOCK = 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2'
const BAG = 'M5 8h14l-1 12H6L5 8zM9 8V6a3 3 0 016 0v2'
const BELL = 'M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4'
const LIST = 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6'
const POWER = 'M12 3v8M6.5 6.5a8 8 0 1011 0'
const CHECK = 'M5 12l5 5 9-10'

export const CUSTOMER_TOUR: TourStep[] = [
  { icon: PIN, title: 'Choose where to deliver', text: 'Tap the place at the top to pick your area or use your current location. We show the towns we deliver to.' },
  { icon: SEARCH, title: 'Find food or groceries', text: 'Search by store name, or tap the microphone to say it. Use the Food and Grocery tabs and the cuisine circles to narrow it down.' },
  { icon: CLOCK, title: 'Order now or for later', text: 'At checkout pick As soon as possible, or choose a time up to two days ahead. Pay in cash or UPI on delivery.' },
  { icon: PIN, title: 'Follow your order', text: 'After you order, a map shows the store, you and the rider, with the distance and when the rider last updated.' },
  { icon: BELL, title: 'Stay informed', text: 'The bell lists updates for your orders. Your round profile button has your orders, details and sign out.' },
]

export const PARTNER_TOUR: TourStep[] = [
  { icon: POWER, title: 'Open and close your store', text: 'Use the switch at the top. Customers can order for now only while the store is open and inside your opening hours.' },
  { icon: LIST, title: 'Work the order board', text: 'New orders appear under New with a sound. Orders booked for later wait under Later and move to New 30 minutes before their time.' },
  { icon: CHECK, title: 'Accept, prepare, hand over', text: 'Tap Accept, then Start preparing, then Mark ready. A rider collects delivery orders; for pickup you hand the order to the customer.' },
  { icon: BAG, title: 'Keep your menu right', text: 'In the Menu tab add items with photos and prices, set stock, and switch an item off when it runs out.' },
]

export const RIDER_TOUR: TourStep[] = [
  { icon: POWER, title: 'Go online', text: 'Switch online to see open delivery jobs near you. Allow location so customers and the store can follow your trip.' },
  { icon: LIST, title: 'Pick a job', text: 'Open jobs show the store and the area. Tap Accept to take one; the full address shows after you accept.' },
  { icon: CHECK, title: 'Follow the steps', text: 'Collect from the store, then deliver. Update each step as you go. Cash to collect is shown on the job.' },
  { icon: PIN, title: 'Location stays on during a trip', text: 'Keep the app open while delivering so your position reaches the customer. Sharing stops when the order is delivered.' },
]
