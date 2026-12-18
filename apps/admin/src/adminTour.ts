import type { TourStep } from './Tour'

const GRID = 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z'
const PIN = 'M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z'
const STORE = 'M4 10v10h16V10M3 10l2-6h14l2 6zM9 20v-6h6v6'
const USERS = 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6'
const LIST = 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6'
const BRUSH = 'M12 3a9 9 0 100 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2a3 3 0 003-3 9 9 0 00-8-11z'

export const ADMIN_TOUR: TourStep[] = [
  { icon: GRID, title: 'Overview', text: 'Totals for users, stores, orders and delivered value, and the latest orders. New stores and riders waiting for you are counted here.' },
  { icon: PIN, title: 'Live map', text: 'See active orders, stores, drop points and online riders on one map. It updates by itself, and each order shows the rider and how recent their location is.' },
  { icon: STORE, title: 'Approve stores', text: 'Open Stores to approve or suspend a store. Tap a store name for its details, menu and orders.' },
  { icon: USERS, title: 'Users and riders', text: 'Activate new accounts, approve riders and suspend accounts in Users. Tap a name to see their orders.' },
  { icon: LIST, title: 'Orders, payouts and offers', text: 'Orders has every order with full details and history. Payouts, Offers and Messages cover money, discount codes and enquiries.' },
  { icon: BRUSH, title: 'Make it yours', text: 'In Appearance change the name, logo and colours. Posters makes pictures for social media and ads.' },
]
