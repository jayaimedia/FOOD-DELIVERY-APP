// Our own food drawings, shown wherever a store or dish has no photo yet.
// No files to download and no licences; a real photo always replaces them.

const plate = (food: React.ReactNode) => <>
  <ellipse cx="60" cy="79" rx="39" ry="6" fill="#000" opacity=".12" />
  <circle cx="60" cy="45" r="36" fill="#fff" />
  <circle cx="60" cy="45" r="29" fill="#f3f4f6" />
  {food}
</>
const bowl = (soup: string, food: React.ReactNode, side = '#e5484d') => <>
  <ellipse cx="60" cy="78" rx="36" ry="6" fill="#000" opacity=".12" />
  <path d="M20 42h80c0 24-17 36-40 36S20 66 20 42z" fill={side} />
  <ellipse cx="60" cy="42" rx="40" ry="14" fill="#fff" />
  <ellipse cx="60" cy="42" rx="34" ry="10.5" fill={soup} />
  {food}
</>
const leaf = (x: number, y: number, turn = 0) => <path transform={`translate(${x} ${y}) rotate(${turn})`} d="M0 0c6-9 14-7 15-6-2 8-8 11-15 6z" fill="#2f9e63" />
const dots = (list: [number, number, number][], fill: string) => list.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={fill} />)

type Art = { match: RegExp; from: string; to: string; draw: () => React.ReactNode }
// First match wins, so the more specific names come first.
const ART: Art[] = [
  { match: /juice|lassi|soda|lime|coffee|tea\b|chai|milk|drink|bever/i, from: '#fff1cc', to: '#ffd27a', draw: () => <>
    <ellipse cx="60" cy="80" rx="26" ry="5" fill="#000" opacity=".12" />
    <path d="M40 22h40l-6 56H46z" fill="#fff" opacity=".9" />
    <path d="M43 36h34l-4.5 39h-25z" fill="#ff9b45" />
    <path d="M64 36l8-30h12" fill="none" stroke="#104e8b" strokeWidth="4" strokeLinecap="round" />
    <circle cx="80" cy="30" r="12" fill="#ffc53d" /><circle cx="80" cy="30" r="8" fill="#ffe58f" /></> },
  { match: /cake|sweet|ladoo|ice ?cream|dessert|bakery|puff|bread|bun|jamun/i, from: '#ffe4ec', to: '#ffb8cc', draw: () => plate(<>
    <path d="M38 40h44v18a6 6 0 01-6 6H44a6 6 0 01-6-6z" fill="#8a4b2d" />
    <path d="M38 40a8 8 0 018-8h28a8 8 0 018 8c-5 7-8-1-13 4s-8-3-13 1-10-4-18-5z" fill="#fff3d6" />
    <circle cx="60" cy="27" r="6" fill="#e5484d" />{leaf(62, 23, -20)}</>) },
  { match: /noodle|chinese|manchur|fried rice|bowl/i, from: '#ffe0d6', to: '#ffab91', draw: () => bowl('#f6c453', <>
    <path d="M32 42c8-9 12 7 20-1s12 8 20 0 10 3 16-1M36 46c8-8 14 5 22-1s14 6 24-2" fill="none" stroke="#e09b1d" strokeWidth="2.5" strokeLinecap="round" />
    {dots([[46, 39, 4], [70, 44, 3.5]], '#c2410c')}{leaf(57, 38, -10)}
    <path d="M70 36l28-22M76 39l28-18" stroke="#7c4a21" strokeWidth="3" strokeLinecap="round" /></>, '#1f2937') },
  { match: /dosa|idli|pesarattu|tiffin|south indian|vada|upma/i, from: '#e5f6dc', to: '#b7e4a0', draw: () => plate(<>
    <path d="M32 54l46-28c7 3 9 10 6 16L44 66c-7-1-11-6-12-12z" fill="#e8a33d" />
    <path d="M38 55l40-24M46 61l36-22" stroke="#f8cd7a" strokeWidth="3" strokeLinecap="round" />
    {dots([[46, 34, 8]], '#fff')}<circle cx="46" cy="34" r="8" fill="none" stroke="#d1d5db" />
    {dots([[73, 58, 8]], '#4d9a4a')}</>) },
  { match: /biryani|pulao|rice|meals|thali|andhra/i, from: '#fff0d1', to: '#ffc978', draw: () => bowl('#e9a227', <>
    <path d="M28 42c4-20 18-24 32-24s28 6 32 24c-10 8-54 8-64 0z" fill="#f4b740" />
    {dots([[44, 32, 2], [54, 26, 2], [66, 30, 2], [76, 36, 2], [58, 38, 2], [48, 41, 2]], '#fff4d6')}
    <path d="M62 27c10-6 18 2 14 9-6 6-18 1-14-9z" fill="#a0461f" />{leaf(40, 28, -30)}{leaf(66, 20, 20)}
    {dots([[52, 33, 3]], '#e5484d')}</>, '#8a3b1e') },
  { match: /fish|prawn|crab|sea ?food|pulusu/i, from: '#d9f0ff', to: '#9fd4ff', draw: () => plate(<>
    <path d="M34 45c10-18 34-18 44 0-10 18-34 18-44 0z" fill="#e2702f" /><path d="M76 45l14-12v24z" fill="#e2702f" />
    {dots([[45, 41, 2.5]], '#17243a')}
    <path d="M54 34c6 7 6 15 0 22M64 36c5 5 5 13 0 18" fill="none" stroke="#f6a15b" strokeWidth="3" strokeLinecap="round" />
    {dots([[75, 63, 7]], '#ffd43b')}{leaf(38, 64, -10)}</>) },
  { match: /naan|roti|tandoor|north indian|kebab|chicken 65|paneer 65|chilli|tikka|fry|starter/i, from: '#ffe3d1', to: '#ffb088', draw: () => plate(<>
    {[[40, 50, -25], [56, 38, 15], [66, 54, -5]].map(([x, y, r]) => <rect key={x} x={x} y={y - 9} width="20" height="17" rx="8" fill="#b4451f" transform={`rotate(${r} ${x + 10} ${y})`} />)}
    <path d="M45 46l8-5M61 34l9 2M71 52l8-2" stroke="#e8793f" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="44" cy="32" r="8" fill="none" stroke="#a855b5" strokeWidth="2.5" />{leaf(52, 66, -20)}{dots([[78, 34, 6]], '#ffd43b')}</>) },
  { match: /grocery|mart|basket|dal|oil|onion|tomato|egg|atta|vegetable|fruit|salad/i, from: '#dff5e6', to: '#a8e6bd', draw: () => <>
    <ellipse cx="60" cy="80" rx="38" ry="5" fill="#000" opacity=".12" />
    {dots([[44, 34, 12]], '#e5484d')}{leaf(42, 23, -30)}
    <path d="M66 14c9 4 10 24 4 34H58c-4-14 0-30 8-34z" fill="#f4b740" />
    <path d="M78 42c2-16 8-24 14-26 3 10 0 22-6 30z" fill="#2f9e63" />
    {dots([[75, 38, 10]], '#ff9b45')}
    <path d="M26 42h68l-7 32a6 6 0 01-6 5H39a6 6 0 01-6-5z" fill="#c98a4b" />
    <path d="M24 42h72v7H24z" fill="#a96f35" /><path d="M42 55v18M60 55v18M78 55v18" stroke="#a96f35" strokeWidth="3" strokeLinecap="round" /></> },
  { match: /./, from: '#e3efff', to: '#b9d6ff', draw: () => bowl('#d9622b', <>
    {dots([[46, 40, 6], [62, 44, 7], [75, 39, 5]], '#a8431a')}{leaf(52, 38, -20)}{leaf(66, 36, 10)}
    <path d="M48 22c-6-6 6-8 0-15M62 24c-6-6 6-8 0-15M76 22c-6-6 6-8 0-15" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></>) },
]

export function FoodArt({ name }: { name: string }) {
  const index = ART.findIndex(a => a.match.test(name))
  const art = ART[index]
  return <svg className="food-art" viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <defs><linearGradient id={`food-bg-${index}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={art.from} /><stop offset="1" stopColor={art.to} /></linearGradient></defs>
    <rect width="120" height="90" fill={`url(#food-bg-${index})`} />
    <circle cx="10" cy="8" r="24" fill="#fff" opacity=".35" /><circle cx="112" cy="86" r="30" fill="#fff" opacity=".25" />
    {art.draw()}
  </svg>
}
