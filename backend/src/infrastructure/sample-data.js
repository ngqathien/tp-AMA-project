// Demo sign-ins only. The application listens on this computer alone.
export const ACCOUNTS = [
  { username: 'mia', name: 'Mia Member', role: 'member', password: 'demo-mia' },
  { username: 'max', name: 'Max Member', role: 'member', password: 'demo-max' },
  { username: 'nora', name: 'Nora Manager', role: 'manager', password: 'demo-nora' },
  { username: 'noah', name: 'Noah Manager', role: 'manager', password: 'demo-noah' },
];

export const ENTRIES = [
  { type: 'policy', title: 'Annual leave', body: `Full-time members get 20 days of paid annual leave each calendar year. Part-time members get a share of this in proportion to their working hours.

Request annual leave at least two weeks before the first day off. Your manager replies within three working days.

Up to 5 unused days carry over to the next year. They expire on 31 March.` },
  { type: 'policy', title: 'Pay dates', body: `Salaries are paid on the 25th of each month. If the 25th falls on a weekend or public holiday, salaries are paid on the last working day before it.

Payslips are available two working days before the pay date.` },
  { type: 'policy', title: 'Remote work', body: `Members may work remotely up to two days each week after their probation period ends. Agree the days with your manager in advance.

Working from another country needs written approval from HR at least 30 days before travel.` },
  { type: 'policy', title: 'Expenses', body: `Submit expense claims within 30 days of the purchase, with a receipt for every item over 10 dollars. Approved claims are paid with the next salary.

Meals during business travel are covered up to 50 dollars a day.` },
  { type: 'policy', title: 'Sick leave', body: `Tell your manager before 9:30 on the first day you are sick. A doctor's note is needed from the third day in a row.

Members get up to 10 days of paid sick leave each calendar year.` },
  { type: 'article', title: 'Booking a meeting room', body: `Open the shared calendar, choose Rooms, and pick a free time. Rooms on the second floor have video equipment. Cancel a booking you no longer need so others can use the room.` },
  { type: 'article', title: 'Connecting to the office printer', body: `Join the office wifi, open your computer's printer settings, and add the printer named Office-2F. If it does not appear, restart your computer and try again.` },
];
