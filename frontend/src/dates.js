export const formatDate = (time) => new Date(time).toLocaleDateString(undefined, { dateStyle: 'long' });
export const formatTime = (time) => new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
