// Favoriete scènes van een lamp, zoals ze ook op de kamerpagina van Home Assistant staan. `name` is precies de naam die de lamp kent.
const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const FAVORITES = {
  'light.lichtpanelen': [
    { name: 'Game', color: '#19c8de', icon: icon('<path d="M7 7h10a5 5 0 0 1 4.8 6.4l-.6 2.1a2.3 2.3 0 0 1-4 .8L15.500 14h-7l-1.700 2.300a2.300 2.300 0 0 1-4-.8l-.6-2.100A5 5 0 0 1 7 7zM8 9v3M6.500 10.500h3M15 11.500h.01M17.500 9.500h.01"/>') },
    { name: 'Rainbow', color: '#f0407c', icon: icon('<path d="M3 17a9 9 0 0 1 18 0M6.500 17a5.500 5.500 0 0 1 11 0M10 17a2 2 0 0 1 4 0"/>') },
    { name: 'Sunset Glow', color: '#ff9f1c', icon: icon('<path d="M7.500 13a4.500 4.500 0 0 1 9 0M3 13h18M6 17h12M9 21h6M12 3v2.500M4.500 6.500l1.700 1.700M19.500 6.500l-1.700 1.700"/>') },
    { name: 'Emerald', color: '#54c25a', icon: icon('<path d="M7 4h10l4 5-9 11L3 9zM3 9h18M9 9l3 11 3-11-3-5z"/>') },
    { name: 'Speeding', color: '#2bb1ff', icon: icon('<path d="M5.600 18.500a9 9 0 1 1 12.800 0M12 14l4-5.500M12 14h.01"/>') },
    { name: 'Circuit', color: '#ffc928', icon: icon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h4l2 2v3M21 15h-4l-2-2v-3M9 4v3M15 20v-3"/>') },
    { name: 'Vision', color: '#a883e0', icon: icon('<path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="2.800"/>') },
    { name: 'Split', color: '#22b8a6', icon: icon('<path d="M12 21v-7L5 6M12 14l7-8M5 10.500V6h4.500M19 10.500V6h-4.500"/>') },
    { name: 'Cyber', color: '#7d8df0', icon: icon('<rect x="6" y="5" width="12" height="14" rx="1.500"/><path d="M3 8h3M3 12h3M3 16h3M18 8h3M18 12h3M18 16h3M10 9h4v6h-4z"/>') },
  ],
};
// Alleen favorieten die deze lamp echt kent.
export const known = (slot, list) => (FAVORITES[slot] ?? []).map((f) => f.name).filter((n) => list.includes(n));
