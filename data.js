/* PawSetu prototype - seed data.
   Everything here is simulated. NGOs, officers, cases and photos are fictional.
   Map is schematic (not to scale): 1 map unit = 60 m. */

var MAP = { w: 400, h: 424, metresPerUnit: 60 };

/* Where a real GPS fix lands on this diagram.
   The ward map is a diagram, not a survey, so there is no true projection. Each ward below is
   anchored to the real area it names (`geo`: the approximate centre of that area, from
   OpenStreetMap), and a fix is drawn at that ward's centre plus its offset from the anchor at
   1 map unit = 60 m. Good enough to show which ward a reporter is standing in; nowhere near
   good enough to be a boundary. */
var GEO = { mPerDegLat: 111320, mPerDegLon: 97630 };

/* Jurisdiction zones. The point of the demo: a pinned point resolves to exactly one zone,
   and that zone owns one NGO and one government veterinary officer. */
var ZONES = [
  { id: 'z5', name: 'Loni & Behta Hajipur', label: [80, 120], geo: [28.7317, 77.2901],
    poly: [[10,22],[152,10],[164,108],[42,138],[6,88]], ngo: 'ngo-z5', vet: 'vet-z5' },
  { id: 'z6', name: 'Muradnagar & Modinagar', label: [300, 80], geo: [28.7734, 77.5034],
    poly: [[206,16],[392,10],[396,86],[336,92],[208,104]], ngo: 'ngo-z6', vet: 'vet-z6' },
  { id: 'z1', name: 'Sahibabad & Rajendra Nagar', label: [92, 250], geo: [28.6677, 77.3682],
    poly: [[12,150],[168,118],[186,238],[34,268],[8,214]], ngo: 'ngo-z1', vet: 'vet-z1' },
  { id: 'z3', name: 'Vaishali & Vasundhara', label: [286, 238], geo: [28.6497, 77.3396],
    poly: [[214,118],[336,96],[352,246],[220,258]], ngo: 'ngo-z3', vet: 'vet-z3' },
  { id: 'z2', name: 'Raj Nagar & Kavi Nagar', label: [110, 372], geo: [28.6819, 77.4461],
    poly: [[36,278],[186,248],[204,378],[44,398],[14,332]], ngo: 'ngo-z2', vet: 'vet-z2' },
  { id: 'z4', name: 'Indirapuram & Nyay Khand', label: [290, 378], geo: [28.6380, 77.3644],
    poly: [[222,268],[358,258],[382,404],[206,392]], ngo: 'ngo-z4', vet: 'vet-z4' }
];

/* Responders. role: NGO, VET (government veterinary officer) or DISTRICT. */
var RESPONDERS = {
  'ngo-z1': { id:'ngo-z1', role:'NGO', org:'Sahibabad Paws Collective', person:'Rehana Q.', zone:'z1' },
  'ngo-z2': { id:'ngo-z2', role:'NGO', org:'Raj Nagar Animal Welfare Trust', person:'Vinod S.', zone:'z2' },
  'ngo-z3': { id:'ngo-z3', role:'NGO', org:'Vasundhara Rescue Circle', person:'Priya M.', zone:'z3' },
  'ngo-z4': { id:'ngo-z4', role:'NGO', org:'Indirapuram Street Animal Aid', person:'Imran A.', zone:'z4' },
  'ngo-z5': { id:'ngo-z5', role:'NGO', org:'Loni Jeev Raksha Sanstha', person:'Sunil K.', zone:'z5' },
  'ngo-z6': { id:'ngo-z6', role:'NGO', org:'Muradnagar Pashu Seva Samiti', person:'Anita D.', zone:'z6' },
  'vet-z1': { id:'vet-z1', role:'VET', org:'Govt. Veterinary Hospital, Sahibabad', person:'Dr. Neha Bansal', zone:'z1' },
  'vet-z2': { id:'vet-z2', role:'VET', org:'Govt. Veterinary Hospital, Raj Nagar', person:'Dr. R. K. Sharma', zone:'z2' },
  'vet-z3': { id:'vet-z3', role:'VET', org:'Govt. Veterinary Hospital, Vaishali', person:'Dr. Meera Chauhan', zone:'z3' },
  'vet-z4': { id:'vet-z4', role:'VET', org:'Govt. Veterinary Hospital, Indirapuram', person:'Dr. Anil Tyagi', zone:'z4' },
  'vet-z5': { id:'vet-z5', role:'VET', org:'Govt. Veterinary Hospital, Loni', person:'Dr. S. K. Yadav', zone:'z5' },
  'vet-z6': { id:'vet-z6', role:'VET', org:'Govt. Veterinary Hospital, Muradnagar', person:'Dr. Poonam Rathi', zone:'z6' },
  'district': { id:'district', role:'DISTRICT', org:'District Animal Husbandry Office, Ghaziabad', person:'Dr. V. K. Singh', zone:null }
};

/* Acceptance windows, in minutes, per escalation tier. */
var TIERS = [
  { tier:0, role:'NGO', window:30, label:'NGO on call' },
  { tier:1, role:'VET', window:45, label:'Government veterinary officer' },
  { tier:2, role:'DISTRICT', window:120, label:'District Animal Husbandry Office' }
];

/* Simulated photos. hash stands in for a perceptual hash: two photos of the same animal
   score close, two different animals do not. */
var PHOTOS = {
  p1: { id:'p1', species:'dog',  tone:'#b98a5a', hash:'a1c3e5f7b9d2', caption:'brown street dog, side profile' },
  p2: { id:'p2', species:'dog',  tone:'#a97c4e', hash:'a1c3e5f7b9d4', caption:'brown street dog, closer' },
  p3: { id:'p3', species:'cat',  tone:'#8d97a6', hash:'c7d1e3a5b9f4', caption:'grey kitten in a drain' },
  p4: { id:'p4', species:'cow',  tone:'#cfd6dd', hash:'e2f4a6c8d1b3', caption:'white cow standing' },
  p5: { id:'p5', species:'bird', tone:'#7fa87f', hash:'b4d6f8a2c1e5', caption:'pigeon on the ground' },
  p6: { id:'p6', species:'dog',  tone:'#c9a071', hash:'d5f7b1e3a9c7', caption:'puppies under a truck' },
  p7: { id:'p7', species:'dog',  tone:'#bd9264', hash:'d5f7b1e3a9c8', caption:'puppies under a truck, second angle' }
};

/* Cases. `reported`, `tierSince`, event times and record times are minutes after 08:00
   on the demo day. The sim clock starts at 10:30 (150). */
var CASES = [
  { id:'PS-1041', zone:'z1', species:'dog', photo:'p1', pin:[86,196], severity:'critical',
    landmark:'Sector 5 park gate, Sahibabad',
    description:'Black street dog near the park gate. Front left leg is bleeding and he will not put weight on it. He took a biscuit but growls if I come close.',
    reported:20, tier:1, tierSince:50, accepted:true, acceptedBy:'vet-z1', acceptedAt:65,
    status:'closed',
    confirmations:[
      { at:26, by:'Aarav S.', note:'Same dog, limp is worse than yesterday.' },
      { at:41, by:'Meena K.', note:'Still there, lying under the neem tree.' },
      { at:58, by:'Rakesh T.', note:'Ate the food I left. Leg looks swollen.' }
    ],
    events:[
      { at:20, kind:'report', text:'Report created from a photo and a pinned location.' },
      { at:20, kind:'route', text:'Routed to Sahibabad Paws Collective and Dr. Neha Bansal (Govt. Veterinary Hospital, Sahibabad).' },
      { at:26, kind:'merge', text:'Duplicate report merged: 1 more confirmation (Aarav S.).' },
      { at:41, kind:'merge', text:'Duplicate report merged: 1 more confirmation (Meena K.).' },
      { at:50, kind:'escalate', text:'NGO window of 30 min expired with no acceptance. Escalated to Dr. Neha Bansal.' },
      { at:58, kind:'merge', text:'Duplicate report merged: 1 more confirmation (Rakesh T.).' },
      { at:65, kind:'accept', text:'Accepted by Dr. Neha Bansal.' },
      { at:100, kind:'arrive', text:'Responder on site.' },
      { at:108, kind:'record', text:'Record updated by Dr. Neha Bansal.' },
      { at:130, kind:'close', text:'Case closed.' }
    ],
    record:{ condition:'Critical - open wound, suspected fracture of the left foreleg',
      treatment:'Wound flushed and dressed, splint applied, IV fluids, painkiller',
      outcome:'Admitted to the shelter; recovery expected in about 4 weeks',
      actedBy:'vet-z1', actedAt:108, closedAt:130 } },

  { id:'PS-1042', zone:'z2', species:'cat', photo:'p3', pin:[120,318], severity:'serious',
    landmark:'Drain outside Raj Nagar District Centre',
    description:'Kitten stuck in an open drain outside the District Centre, mewing for an hour. Too deep for me to reach. The mother cat is sitting nearby.',
    reported:132, tier:0, tierSince:132, accepted:false, acceptedBy:null, acceptedAt:null,
    status:'open', confirmations:[],
    events:[
      { at:132, kind:'report', text:'Report created from a photo and a pinned location.' },
      { at:132, kind:'route', text:'Routed to Raj Nagar Animal Welfare Trust and Dr. R. K. Sharma (Govt. Veterinary Hospital, Raj Nagar).' }
    ],
    record:null },

  { id:'PS-1043', zone:'z5', species:'cow', photo:'p4', pin:[72,66], severity:'critical',
    landmark:'Behta Hajipur crossing, Loni',
    description:'White cow near the crossing with a maggot wound on her back. She is standing in the sun and not moving.',
    reported:90, tier:1, tierSince:96, accepted:true, acceptedBy:'vet-z5', acceptedAt:106,
    status:'open', confirmations:[],
    events:[
      { at:90, kind:'report', text:'Report created from a photo and a pinned location.' },
      { at:90, kind:'route', text:'Routed to Loni Jeev Raksha Sanstha and Dr. S. K. Yadav (Govt. Veterinary Hospital, Loni).' },
      { at:96, kind:'decline', text:'Declined by Loni Jeev Raksha Sanstha: no large-animal vehicle. Escalated immediately to Dr. S. K. Yadav.' },
      { at:106, kind:'accept', text:'Accepted by Dr. S. K. Yadav.' }
    ],
    record:null },

  { id:'PS-1044', zone:'z3', species:'dog', photo:'p6', pin:[270,180], severity:'stable',
    landmark:'Vaishali Sector 4 market',
    description:'Three puppies under a parked truck near the market. No mother seen since morning.',
    reported:112, tier:0, tierSince:112, accepted:true, acceptedBy:'ngo-z3', acceptedAt:125,
    status:'open',
    confirmations:[
      { at:120, by:'Sana P.', note:'Three puppies, same spot, one has a cut paw.' },
      { at:128, by:'Deepak R.', note:'Truck owner says it will move at noon.' }
    ],
    events:[
      { at:112, kind:'report', text:'Report created from a photo and a pinned location.' },
      { at:112, kind:'route', text:'Routed to Vasundhara Rescue Circle and Dr. Meera Chauhan (Govt. Veterinary Hospital, Vaishali).' },
      { at:120, kind:'merge', text:'Duplicate report merged: 1 more confirmation (Sana P.).' },
      { at:125, kind:'accept', text:'Accepted by Priya M. (Vasundhara Rescue Circle).' },
      { at:128, kind:'merge', text:'Duplicate report merged: 1 more confirmation (Deepak R.).' },
      { at:145, kind:'arrive', text:'Responder on site.' },
      { at:145, kind:'record', text:'Record updated by Priya M.' }
    ],
    record:{ condition:'Stable - dehydrated; one pup with a cut paw',
      treatment:'Moved to a foster home, cut cleaned, deworming started',
      outcome:null, actedBy:'ngo-z3', actedAt:145, closedAt:null } },

  { id:'PS-1045', zone:'z4', species:'bird', photo:'p5', pin:[286,330], severity:'serious',
    landmark:'Nyay Khand 1, Indirapuram',
    description:'Pigeon on the ground in Nyay Khand 1, right wing dragging, cannot fly. I have it in a box with water.',
    reported:146, tier:0, tierSince:146, accepted:false, acceptedBy:null, acceptedAt:null,
    status:'open', confirmations:[],
    events:[
      { at:146, kind:'report', text:'Report created from a photo and a pinned location.' },
      { at:146, kind:'route', text:'Routed to Indirapuram Street Animal Aid and Dr. Anil Tyagi (Govt. Veterinary Hospital, Indirapuram).' }
    ],
    record:null },

  { id:'PS-1046', zone:'z3', species:'dog', photo:'p2', pin:[300,150], severity:'critical',
    landmark:'Kaushambi main road, near the divider',
    description:'Dog hit by a car on the main road, lying near the divider. Moving but cannot stand.',
    reported:-20, tier:2, tierSince:55, accepted:false, acceptedBy:null, acceptedAt:null,
    status:'open', confirmations:[],
    events:[
      { at:-20, kind:'report', text:'Report created from a photo and a pinned location.' },
      { at:-20, kind:'route', text:'Routed to Vasundhara Rescue Circle and Dr. Meera Chauhan (Govt. Veterinary Hospital, Vaishali).' },
      { at:10, kind:'escalate', text:'NGO window of 30 min expired with no acceptance. Escalated to Dr. Meera Chauhan.' },
      { at:55, kind:'escalate', text:'Veterinary officer window of 45 min expired with no acceptance. Escalated to the District Animal Husbandry Office.' }
    ],
    record:null }
];

/* One-tap demo reports, so nothing has to be typed at a screening. */
var PRESETS = [
  { key:'dup', label:'Duplicate report', hint:'puppies, Vaishali - should merge into PS-1044',
    species:'dog', photo:'p7', pin:[270.6,180.4], severity:'stable',
    landmark:'Vaishali Sector 4 market', description:'Two puppies still under the truck, one is limping now.' },
  { key:'near', label:'Nearby, different animal', hint:'dog near PS-1042 - same street, no merge',
    species:'dog', photo:'p1', pin:[121.5,319], severity:'serious',
    landmark:'Raj Nagar District Centre service lane', description:'Brown dog sitting near the service lane, holding up one front paw.' },
  { key:'new', label:'New case', hint:'cow in Muradnagar - empty zone, new case',
    species:'cow', photo:'p4', pin:[298,50], severity:'critical',
    landmark:'Muradnagar bus stand',
    description:'Cow lying near the bus stand, unable to get up, flies around a wound on the flank.' }
];
