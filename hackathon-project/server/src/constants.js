export const STATUSES = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'];

// from -> to -> roles allowed to make that move (enforced on the server)
export const TRANSITIONS = {
  Requested: { Accepted: ['provider'], Cancelled: ['customer', 'provider', 'admin'] },
  Accepted: { 'On the way': ['provider'], Cancelled: ['customer', 'provider', 'admin'] },
  'On the way': { 'In Progress': ['provider'], Cancelled: ['provider', 'admin'] },
  'In Progress': { Completed: ['provider'], Cancelled: ['admin'] },
  Completed: {},
  Cancelled: {},
};
