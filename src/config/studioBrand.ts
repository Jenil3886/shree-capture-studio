export const studioBrand = {
  name: 'Shree Capture',
  email: 'shreemukundamcapture@gmail.com',
  contacts: [
    {
      name: 'Jenil Gajera',
      phone: '+91 63511 95084',
      whatsapp: '916351195084',
    },
    {
      name: 'Darshan Gajera',
      phone: '+91 99041 13173',
      whatsapp: '919904113173',
    },
    {
      name: 'Prince Gajera',
      phone: '+91 83479 97413',
      whatsapp: '918347997413',
    },
  ],
};

export const studioContactText = studioBrand.contacts
  .map((person) => `${person.name}: ${person.phone}`)
  .join(' · ');
