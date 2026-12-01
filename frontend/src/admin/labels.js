export const ROLES = [
  ['OWNER', 'Owner'],
  ['MANAGER', 'Manager'],
  ['STAFF', 'Staff'],
]

export const LEAD_STATUSES = [
  ['NEW', 'New'],
  ['CONTACTED', 'Contacted'],
  ['SITE_VISIT', 'Site visit'],
  ['QUOTATION_SENT', 'Quotation sent'],
  ['NEGOTIATION', 'Negotiation'],
  ['WON', 'Won'],
  ['LOST', 'Lost'],
]

export const LEAD_SOURCES = [
  ['WEBSITE', 'Website form'],
  ['ASSISTANT', 'Website assistant'],
  ['WHATSAPP', 'WhatsApp'],
  ['PHONE', 'Phone call'],
  ['INSTAGRAM', 'Instagram'],
  ['WALK_IN', 'Walk-in'],
  ['REFERRAL', 'Referral'],
  ['OTHER', 'Other'],
]

export const BUSINESS_LINES = [
  ['UPVC', 'UPVC Works'],
  ['PLYWOOD', 'Plywood Works'],
  ['BOTH', 'UPVC & Plywood'],
]

export const PROPERTY_TYPES = [
  ['APARTMENT', 'Apartment'],
  ['HOUSE', 'Independent house'],
  ['VILLA', 'Villa'],
  ['COMMERCIAL', 'Commercial / office'],
  ['OTHER', 'Other'],
]

export const WORK_CATEGORIES = [
  ['KITCHEN', 'Kitchens'],
  ['WARDROBE', 'Wardrobes'],
  ['WINDOWS', 'Windows & Doors'],
  ['FULL_HOME', 'Full Homes'],
  ['LIVING', 'TV & Living'],
  ['POOJA', 'Pooja Units'],
  ['BATHROOM', 'Bathroom & Utility'],
  ['OTHER', 'Other Works'],
]

export const ARTWORK = [
  ['kitchen', 'Kitchen'],
  ['wardrobe', 'Wardrobe'],
  ['windowArt', 'Window'],
  ['home', 'Living room'],
  ['material', 'Material swatches'],
  ['before', 'Old kitchen (before)'],
]

export const FAQ_TOPICS = [
  ['GENERAL', 'General'],
  ['UPVC', 'UPVC'],
  ['PLYWOOD', 'Plywood'],
  ['PROCESS', 'Process & pricing'],
]

export const FOLLOW_UP_KINDS = [
  ['CALL', 'Call'],
  ['WHATSAPP', 'WhatsApp'],
  ['SITE_VISIT', 'Site visit'],
  ['MEETING', 'Meeting'],
  ['QUOTATION', 'Send quotation'],
]

export const ACTIVITY_KINDS = [
  ['NOTE', 'Note'],
  ['CALL', 'Call'],
  ['WHATSAPP', 'WhatsApp'],
  ['VISIT', 'Site visit'],
]

export const label = (list, key) => list.find(([k]) => k === key)?.[1] || key || '—'
