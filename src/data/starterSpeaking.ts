import { SpeakingScenario } from '../types/petify';

export const STARTER_SPEAKING_SCENARIOS: SpeakingScenario[] = [
  {
    id: 'speaking-part1-interview',
    title: 'Part 1 — Personal Interview (Daily Life & Hobbies)',
    part: 'part1',
    isOfficialFormat: true,
    topic: 'daily-life',
    difficulty: 'B1 Standard',
    instructions:
      'Unofficial Cambridge-style Speaking practice. Answer the AI examiner’s personal questions naturally using complete sentences and brief reasons.',
    promptQuestion:
      'Good morning! Let’s start with a few questions about yourself. Where do you live, and what do you like most about your neighbourhood?',
    followUpPrompts: [
      'What do you usually enjoy doing in your free time after school or work?',
      'Do you prefer spending weekends with family or with friends? Why?',
      'Tell me about something interesting you plan to do next month.',
    ],
    vocabSupport: ['neighbourhood', 'quiet / lively', 'hang out with', 'look forward to', 'convenient'],
    usefulPhrases: [
      'I live in a...',
      'What I enjoy most about it is...',
      'In my free time, I tend to...',
      'Actually, I prefer ... because...',
    ],
  },
  {
    id: 'speaking-part2-picnic',
    title: 'Part 2 — Extended Turn: Friends Having a Park Picnic',
    part: 'part2',
    isOfficialFormat: true,
    topic: 'family-friends',
    difficulty: 'B1 Standard',
    imageUrl: '/src/assets/images/speaking_park_picnic_1795834910232.jpg',
    instructions:
      'Unofficial Cambridge-style Speaking practice. Look closely at the photograph and describe what you can see for about one minute. Mention the people, what they are doing, the setting, and the atmosphere.',
    promptQuestion:
      'Please describe this photograph in detail. Talk about who is in the picture, what they are doing, and how you think they feel.',
    followUpPrompts: [
      'Would you enjoy spending an afternoon like this? Why or why not?',
    ],
    vocabSupport: ['checkered blanket', 'acoustic guitar', 'fresh fruit', 'sandwiches', 'cheerful atmosphere'],
    usefulPhrases: [
      'In this photograph, I can see...',
      'In the middle / on the left / on the right...',
      'They seem to be enjoying...',
      'It looks like a warm, sunny afternoon because...',
    ],
  },
  {
    id: 'speaking-part2-library',
    title: 'Part 2 — Extended Turn: Studying in a Modern Library',
    part: 'part2',
    isOfficialFormat: true,
    topic: 'education-school',
    difficulty: 'B1 Standard',
    imageUrl: '/src/assets/images/speaking_library_study_1795834910534.jpg',
    instructions:
      'Unofficial Cambridge-style Speaking practice. Describe this photograph for around one minute. Focus on the students, the objects on the table, and the study environment.',
    promptQuestion:
      'Here is a photograph of two students studying together. Please tell me what you can see in the picture.',
    followUpPrompts: [
      'Do you prefer studying alone at home or with a partner in a library?',
    ],
    vocabSupport: ['wooden desk', 'open notebooks', 'bookshelves', 'concentrating', 'natural light'],
    usefulPhrases: [
      'The photo shows two students sitting...',
      'One of them is writing while the other...',
      'In the background, there are tall windows and...',
      'The atmosphere appears calm and focused.',
    ],
  },
  {
    id: 'speaking-part2-train',
    title: 'Part 2 — Extended Turn: Travellers at the Railway Station',
    part: 'part2',
    isOfficialFormat: true,
    topic: 'transport',
    difficulty: 'B1 Standard',
    imageUrl: '/src/assets/images/speaking_train_station_1795834911910.jpg',
    instructions:
      'Unofficial Cambridge-style Speaking practice. Describe the scene at the train station for about one minute.',
    promptQuestion:
      'Look at this photograph of travellers on a station platform. Please describe what is happening.',
    followUpPrompts: [
      'What do you think are the advantages of travelling by train?',
    ],
    vocabSupport: ['platform', 'departure board', 'backpacks', 'commuter train', 'waiting'],
    usefulPhrases: [
      'At the front of the picture, three travellers...',
      'They are looking up at...',
      'On the left side, a red train is arriving...',
      'They look ready for a journey because...',
    ],
  },
  {
    id: 'speaking-part2-cooking',
    title: 'Part 2 — Extended Turn: Cooking Together at Home',
    part: 'part2',
    isOfficialFormat: true,
    topic: 'food-health',
    difficulty: 'B1 Foundation',
    imageUrl: '/src/assets/images/speaking_cooking_kitchen_1795834910735.jpg',
    instructions:
      'Unofficial Cambridge-style Speaking practice. Describe the family cooking scene for approximately one minute.',
    promptQuestion:
      'Please describe what you can see in this kitchen photograph.',
    followUpPrompts: [
      'Do you like cooking with family or friends? What is your favourite meal to make?',
    ],
    vocabSupport: ['chopping board', 'fresh vegetables', 'potted herbs', 'wooden counter', 'smiling'],
    usefulPhrases: [
      'In the centre of the kitchen, two people are...',
      'There are colourful vegetables on...',
      'They appear to be having a great time...',
    ],
  },
  {
    id: 'speaking-part3-discussion',
    title: 'Part 3 — Collaborative Discussion: Weekend School Trip',
    part: 'part3',
    isOfficialFormat: true,
    topic: 'education-school',
    difficulty: 'B1 Standard',
    instructions:
      'Unofficial Cambridge-style Speaking practice. Imagine your class is choosing a day trip for the end of term. Discuss the options below with your AI partner, give reasons, respond to your partner’s ideas, and agree on the best choice.',
    promptQuestion:
      'Our class wants to go on a one-day trip together next month. Let’s talk about the different places we could visit and decide which one would be best for everyone.',
    followUpPrompts: [
      'That’s an interesting point. What about students who aren’t keen on walking far?',
      'Which option do you think gives us the best mix of fun and learning?',
      'Shall we make our final decision now? Which place should we choose?',
    ],
    discussionOptions: [
      { label: 'Science Museum', description: 'Interactive space & energy exhibits, indoor café, city centre.' },
      { label: 'Mountain Adventure Park', description: 'Zip-lining, forest trails, outdoor picnic area.' },
      { label: 'Historic Castle & Boat Tour', description: 'Guided river cruise and medieval history tour.' },
      { label: 'Coastal Marine Centre', description: 'Sea wildlife talks, beach clean-up, rock pools.' },
    ],
    vocabSupport: ['suitable for everyone', 'in case it rains', 'affordable', 'educational', 'on the other hand'],
    usefulPhrases: [
      'What do you think about going to...?',
      'I see what you mean, however...',
      'That’s a great idea because...',
      'So, do we agree that ... is the best choice?',
    ],
  },
  {
    id: 'speaking-part4-general',
    title: 'Part 4 — General Conversation: Travel & Technology',
    part: 'part4',
    isOfficialFormat: true,
    topic: 'technology-communication',
    difficulty: 'B1 Challenge',
    instructions:
      'Unofficial Cambridge-style Speaking practice. Discuss broader opinions and give examples from your life.',
    promptQuestion:
      'Now let’s talk a bit more about travelling and school trips. How has technology changed the way people plan and experience holidays today?',
    followUpPrompts: [
      'Do you think taking lots of photos stops people from enjoying the moment?',
      'What can young people learn from visiting new places in their own country?',
      'In the future, do you think virtual museum tours will replace real visits?',
    ],
    vocabSupport: ['navigation apps', 'share memories', 'distraction', 'hands-on experience', 'convenience'],
    usefulPhrases: [
      'In my opinion, technology makes it much easier to...',
      'For example, when my family travelled...',
      'Although apps are helpful, I still believe...',
    ],
  },
  {
    id: 'speaking-free-ordering-food',
    title: 'Free Conversation — Ordering Food at a Busy Café',
    part: 'free-conversation',
    isOfficialFormat: false,
    topic: 'food-health',
    difficulty: 'B1 Foundation',
    instructions:
      'Natural conversation practice with Buzz your AI tutor. Ask about ingredients, order a meal and drink, and handle a small menu change.',
    promptQuestion:
      'Hi there! Welcome to Sunny Corner Café. I’m taking orders today—what would you like to eat or drink, and do you have any food preferences?',
    followUpPrompts: [
      'We’ve actually just run out of roast chicken—would you like grilled vegetables or tuna instead?',
      'Would you like that to eat here or take away?',
    ],
    vocabSupport: ['vegetarian option', 'allergic to', 'sparkling water', 'bill / receipt', 'take away'],
    usefulPhrases: ['Could I have..., please?', 'Does that dish contain...?', 'I’ll take that instead, thanks.'],
  },
  {
    id: 'speaking-free-travel-plans',
    title: 'Free Conversation — Making Travel Plans with a Friend',
    part: 'free-conversation',
    isOfficialFormat: false,
    topic: 'travel-holidays',
    difficulty: 'B1 Standard',
    instructions:
      'Natural conversation practice. Plan a two-day weekend trip by train with your AI conversation partner.',
    promptQuestion:
      'Hey! I’m really excited about our weekend trip next month. Should we stay near the coast or visit a historic town? What do you feel like doing?',
    followUpPrompts: [
      'How should we travel there, and what time should we leave on Saturday morning?',
      'What should we pack in case the weather changes?',
    ],
    vocabSupport: ['return ticket', 'youth hostel', 'sightseeing', 'pack light', 'itinerary'],
    usefulPhrases: ['How about taking the early train?', 'I’d rather stay somewhere quiet...', 'Let’s check the forecast first.'],
  },
  {
    id: 'speaking-free-environment',
    title: 'Free Conversation — Discussing Environmental Solutions',
    part: 'free-conversation',
    isOfficialFormat: false,
    topic: 'environment-nature',
    difficulty: 'B1 Challenge',
    instructions:
      'Natural conversation practice. Share your views on plastic waste, recycling, and green habits at school.',
    promptQuestion:
      'Our town council wants schools to reduce plastic waste this year. What small changes do you think students could realistically make every day?',
    followUpPrompts: [
      'Why do some people find it hard to recycle properly?',
      'What would encourage more teenagers to walk or cycle to school?',
    ],
    vocabSupport: ['reusable bottle', 'single-use plastic', 'recycling bins', 'public transport', 'raise awareness'],
    usefulPhrases: ['One simple step would be to...', 'The main reason is that...', 'If schools provided..., more students would...'],
  },
  {
    id: 'speaking-free-careers',
    title: 'Free Conversation — Discussing Future Careers & Part-Time Jobs',
    part: 'free-conversation',
    isOfficialFormat: false,
    topic: 'jobs-careers',
    difficulty: 'B1 Standard',
    instructions:
      'Natural conversation practice. Talk about career interests, useful skills, and whether students should try part-time work.',
    promptQuestion:
      'Have you thought about what kind of career you might enjoy in the future, and what skills would help you do it well?',
    followUpPrompts: [
      'Do you think working with people or working with technology suits you better?',
      'What can teenagers learn from weekend volunteering or part-time jobs?',
    ],
    vocabSupport: ['communication skills', 'teamwork', 'gain experience', 'ambitious', 'rewarding'],
    usefulPhrases: ['I’ve always been interested in...', 'I think I’m quite good at...', 'It would be great experience because...'],
  },
];
