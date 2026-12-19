window.Tripmate = window.Tripmate || {};

// Prototype content. Distances and times are rough road estimates, weather is sample data.
Tripmate.data = {
  months: ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'],

  globeTips: [
    'Drag the globe to spin the world!',
    'Where should we land next?',
    'Type a place below and I’ll plan it!',
  ],

  // Kerala coast, ordered north to south so the route is a sensible drive
  stops: [
    {
      id: 'kochi',
      name: 'Kochi',
      title: 'Fort Kochi',
      sub: 'Fort Kochi, Chinese Nets',
      lon: 76.27,
      lat: 9.93,
      scene: 'nets',
      places: [
        ['Chinese Nets', '🎣', '#f5b06b'],
        ['Fort Kochi Walk', '🚶', '#d99a6c'],
        ['St. Francis Church', '⛪', '#c9b08a'],
        ['Mattancherry Palace', '🏛️', '#b98a6a'],
      ],
      plan: [
        ['09:00', 'Arrive at Fort Kochi'],
        ['10:30', 'Chinese Nets and beach walk'],
        ['12:30', 'Lunch at a local café'],
        ['15:00', 'St. Francis Church and Mattancherry'],
        ['18:00', 'Sunset at Fort Kochi'],
      ],
      stay: [
        ['Heritage homestay', 'Old Fort Kochi lanes, walkable to the nets'],
        ['Boutique stay', 'Close to the beach and cafés'],
      ],
      tips: [
        'The Chinese nets look best around sunset.',
        'Carry some cash for small stalls and auto-rickshaws.',
        'The Fort Kochi to Ernakulam ferry is cheap and scenic.',
      ],
    },
    {
      id: 'alleppey',
      name: 'Alleppey',
      title: 'Alleppey Backwaters',
      sub: 'Vembanad Lake, houseboat life',
      lon: 76.33,
      lat: 9.49,
      scene: 'boat',
      places: [
        ['Houseboat Cruise', '🛶', '#8cc7a1'],
        ['Alleppey Beach', '🏖️', '#f3cf8e'],
        ['Kuttanad Paddy Fields', '🌾', '#a9cf7a'],
        ['Village Canals', '🛖', '#9fc2b2'],
      ],
      plan: [
        ['12:00', 'Board the houseboat'],
        ['13:00', 'Kerala lunch on board'],
        ['15:00', 'Cruise through the canals'],
        ['18:00', 'Sunset where the boat anchors'],
      ],
      stay: [
        ['Houseboat overnight', 'Sleep on the water, meals included in most packages'],
        ['Lakeside resort', 'Quiet option on the shore'],
      ],
      tips: [
        'Book houseboats ahead in peak season.',
        'Bring mosquito repellent for the evening.',
        'Ask whether a package is a day cruise or overnight.',
      ],
    },
    {
      id: 'varkala',
      name: 'Varkala',
      title: 'Varkala Cliff',
      sub: 'Cliff, beach, sunset',
      lon: 76.72,
      lat: 8.73,
      scene: 'cliff',
      places: [
        ['Varkala Cliff', '🌅', '#f09a6b'],
        ['Papanasam Beach', '🏖️', '#f3cf8e'],
        ['Janardhana Swamy Temple', '🛕', '#d3a97a'],
        ['Cliff Cafés', '☕', '#c79a74'],
      ],
      plan: [
        ['08:00', 'Sunrise walk on the cliff'],
        ['10:00', 'Papanasam Beach'],
        ['13:00', 'Café lunch with a sea view'],
        ['17:30', 'Sunset walk along the cliff'],
      ],
      stay: [
        ['Cliff-top guesthouse', 'Steps from the cafés and the sunset'],
        ['Beach homestay', 'Quieter, closer to the sand'],
      ],
      tips: [
        'Cliff cafés fill up around sunset.',
        'Swim only where lifeguards have marked safe areas.',
        'Dress modestly at the Janardhana Swamy Temple.',
      ],
    },
  ],

  // Rough road estimates between consecutive stops
  legs: [
    { km: 55, min: 80 },
    { km: 105, min: 150 },
  ],

  weather: [
    ['Mon', 29, 10, '☀️'],
    ['Tue', 28, 30, '⛅'],
    ['Wed', 27, 60, '🌦️'],
    ['Thu', 28, 20, '☀️'],
    ['Fri', 26, 70, '🌧️'],
  ],

  notices: [
    ['🌧️', 'Rain is likely on Wednesday and Friday in Kerala.'],
    ['🧭', 'Tell Hero where you want to go and get a route.'],
    ['👯', 'Add friends from the menu to plan together.'],
  ],

  friends: ['Asha'],
  expenses: [['Houseboat', 6500]],
  gallery: ['🌅', '🍛', '🛶', '🍃', '🏖️', '🐘'],
};
