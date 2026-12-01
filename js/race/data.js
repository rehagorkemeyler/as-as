// ---------------------------------------------------------------
//  Teams, luck cards and the question bank for the kart race.
//  Edit the QUESTIONS lists to add or change questions.
// ---------------------------------------------------------------

// Teams choose a colour. The team name comes with the colour.
export const PALETTE = [
  { key: 'red',    name: 'Red Rockets',     short: 'Red',    color: '#ff4757', dark: '#b8212f', emoji: '🚀' },
  { key: 'orange', name: 'Orange Tigers',   short: 'Orange', color: '#ff8c1a', dark: '#b35a00', emoji: '🐯' },
  { key: 'yellow', name: 'Yellow Stars',    short: 'Yellow', color: '#ffc312', dark: '#b88400', emoji: '⭐' },
  { key: 'green',  name: 'Green Lightning', short: 'Green',  color: '#2ed573', dark: '#17914a', emoji: '⚡' },
  { key: 'teal',   name: 'Teal Sharks',     short: 'Teal',   color: '#19c9b8', dark: '#0d7f74', emoji: '🦈' },
  { key: 'blue',   name: 'Blue Comets',     short: 'Blue',   color: '#2e8fff', dark: '#1554b0', emoji: '☄️' },
  { key: 'purple', name: 'Purple Ninjas',   short: 'Purple', color: '#a55eea', dark: '#6c2db3', emoji: '🥷' },
  { key: 'pink',   name: 'Pink Flamingos',  short: 'Pink',   color: '#ff5fb8', dark: '#c2187a', emoji: '🦩' },
];
export const DEFAULT_COLORS = ['red', 'blue', 'green', 'yellow', 'pink'];
export const MAX_ROUNDS = 6;

export const LEVELS = [
  { key: 'easy',   stars: 1, label: 'Easy',   bonus: 1, card: false, time: 25, desc: 'Roll +1' },
  { key: 'medium', stars: 2, label: 'Medium', bonus: 2, card: false, time: 30, desc: 'Roll +2' },
  { key: 'hard',   stars: 3, label: 'Hard',   bonus: 3, card: true,  time: 40, desc: 'Roll +3 and a luck card' },
];

// ---------- Luck cards ----------
// target: null | 'other' | 'ahead'
// say: sentence the team (or the victim team, if sayBy = 'target') reads aloud. {T} = target team, {ME} = own team.
export const CARDS = {
  rocket:    { name: 'Rocket',         icon: '🚀', color: '#ff9f1c', target: null,    good: true,  text: 'Zoom! Move forward {N} squares.',                 say: 'We are as fast as a rocket!' },
  shield:    { name: 'Shield',         icon: '🛡️', color: '#22d3bd', target: null,    good: true,  text: 'Blocks one attack until your next turn.',          say: 'Our kart is as strong as a wall!' },
  twin:      { name: 'As Fast As',     icon: '👯', color: '#ffd23f', target: 'ahead', good: true,  text: 'Choose a team in front of you. Jump next to them!', say: 'Now we are as fast as the {T}!' },
  push:      { name: 'Not As Fast As', icon: '👊', color: '#ff5d73', target: 'other', good: false, text: 'Choose a team. They go back 3 squares.',          say: "You aren't as fast as us!" },
  freeze:    { name: 'Freeze',         icon: '❄️', color: '#7fd6ff', target: 'other', good: false, text: 'Choose a team. They miss their next turn.',       say: 'You are as cold as ice!' },
  snail:     { name: 'Snail',          icon: '🐌', color: '#b5e655', target: 'other', good: false, text: 'Choose a team. Their next roll is only 1.',       say: 'You are as slow as a snail!' },
  swap:      { name: 'Swap',           icon: '🔄', color: '#8b6cff', target: 'ahead', good: true,  text: 'Choose a team in front of you. Swap places!',     say: "Ha! You aren't as lucky as us!" },
  lightning: { name: 'Lightning',      icon: '⚡', color: '#ffe94d', target: null,    good: true,  text: 'Every other team goes back 2 squares.',           say: 'Nobody is as fast as us!' },
  tornado:   { name: 'Tornado',        icon: '🌪️', color: '#9fb3c8', target: null,    good: true,  text: 'All karts change places. Total chaos!',           say: 'The tornado is as fast as the wind!' },
  oil:       { name: 'Oil Slick',      icon: '🛢️', color: '#6b6f80', target: null,    good: false, text: 'Oops! You slide back 2 squares.',                 say: "Oops! We aren't as lucky as we think!" },
  double:    { name: 'Lucky Dice',     icon: '🎲', color: '#ff6fb5', target: null,    good: true,  text: 'Roll the dice again right now!',                  say: 'We are as lucky as a cat!' },
  comet:     { name: 'Comet',          icon: '☄️', color: '#ff7a45', target: null,    good: true,  text: 'Hits the team in first place: back 3 squares. Shields do not help!', say: "The leader isn't as safe as they think!" },
  magnet:    { name: 'Magnet',         icon: '🧲', color: '#e84393', target: null,    good: true,  text: 'Pull yourself right behind the team in first place!', say: 'We are as close as a shadow!' },
};

// Mario-Kart style decks: the further behind you are, the better your cards.
export const DECKS = {
  front:  ['rocket', 'oil', 'freeze', 'double', 'snail', 'push', 'shield'],
  middle: ['push', 'push', 'freeze', 'snail', 'rocket', 'swap', 'double', 'twin', 'comet', 'shield'],
  back:   ['twin', 'magnet', 'magnet', 'lightning', 'rocket', 'comet', 'swap', 'push', 'tornado'],
};

// ---------- Question bank ----------
// type: 'mc'    { q, options, answer }               (answer = index)
//       'tf'    { q, answer: true|false }
//       'tiles' { words: [...correct order], extra: [...distractors] }
//       'fix'   { words: [...], wrong: index, fix: 'correct word' }   (tap the wrong word)
export const QUESTIONS = {
  easy: [
    { type: 'mc', q: "Ankara isn't ___ big as Istanbul.", options: ['as', 'than', 'more'], answer: 0 },
    { type: 'mc', q: 'My bag is as heavy ___ your bag.', options: ['than', 'as', 'so'], answer: 1 },
    { type: 'tf', q: 'A bicycle is as fast as a plane.', answer: false },
    { type: 'tf', q: 'Summer is as hot as winter.', answer: false },
    { type: 'tf', q: '1 kilo of apples is as heavy as 1 kilo of bananas.', answer: true },
    { type: 'mc', q: 'Tea ___ as cold as ice cream.', options: ['is', "isn't", "aren't"], answer: 1 },
    { type: 'mc', q: 'My pencil ___ as long as my ruler.', options: ["isn't", "aren't", 'not'], answer: 0 },
    { type: 'tf', q: 'A minute is as long as 60 seconds.', answer: true },
    { type: 'mc', q: "Our classroom isn't as ___ as the school garden.", options: ['bigger', 'big', 'biggest'], answer: 1 },
    { type: 'mc', q: "Lemons aren't as ___ as chocolate.", options: ['sweet', 'sweeter', 'sweetest'], answer: 0 },
    { type: 'tf', q: 'A phone is as heavy as a car.', answer: false },
    { type: 'tf', q: 'A week is as long as 7 days.', answer: true },
    { type: 'mc', q: "The Moon isn't as ___ as the Sun.", options: ['hotter', 'hottest', 'hot'], answer: 2 },
    { type: 'mc', q: 'Is your sister as ___ as you?', options: ['tall', 'taller', 'tallest'], answer: 0 },
    { type: 'tf', q: 'A taxi is as big as a bus.', answer: false },
    { type: 'mc', q: "Ice cream isn't as healthy ___ fruit.", options: ['like', 'than', 'as'], answer: 2 },
    { type: 'tf', q: 'Twelve months are as long as one year.', answer: true },
    { type: 'mc', q: 'Ayşe is 12. Elif is 12. Ayşe is ___ old as Elif.', options: ['as', 'so', 'than'], answer: 0 },
    { type: 'mc', q: 'My shoes ___ as new as your shoes.', options: ["isn't", "aren't", "don't"], answer: 1 },
    { type: 'tf', q: 'A mountain is as high as a house.', answer: false },
  ],
  medium: [
    { type: 'mc', q: 'My pencil is 15 cm long. My ruler is 30 cm long. Which sentence is true?', options: ["A pencil isn't as long as a ruler.", 'A pencil is as long as a ruler.', "A ruler isn't as long as a pencil."], answer: 0 },
    { type: 'mc', q: 'Ali is 150 cm tall. Can is 150 cm tall, too. Which sentence is true?', options: ["Ali isn't as tall as Can.", 'Ali is as tall as Can.', 'Ali is as taller as Can.'], answer: 1 },
    { type: 'tiles', words: ['My bag', "isn't", 'as', 'heavy', 'as', 'my desk.'], extra: ['than'] },
    { type: 'tiles', words: ['A bike', "isn't", 'as', 'fast', 'as', 'a car.'], extra: ['more'] },
    { type: 'mc', q: 'Today it is 5°C in Ankara and 18°C in Antalya. Which sentence is true?', options: ["Antalya isn't as warm as Ankara.", 'Ankara is as warm as Antalya.', "Ankara isn't as warm as Antalya."], answer: 2 },
    { type: 'tiles', words: ['Is', 'your phone', 'as', 'new', 'as', 'mine?'], extra: ['than'] },
    { type: 'mc', q: 'I got 90 in my Math test and 90 in my English test. Which sentence is true?', options: ['My Math score is as good as my English score.', "My Math score isn't as good as my English score.", 'My Math score is as better as my English score.'], answer: 0 },
    { type: 'tiles', words: ['Winter', "isn't", 'as', 'hot', 'as', 'summer.'], extra: ['hotter'] },
    { type: 'mc', q: 'My tablet weighs 500 g. My laptop weighs 2 kg. Which sentence is true?', options: ["A laptop isn't as heavy as a tablet.", "A tablet isn't as heavy as a laptop.", 'A tablet is as heavy as a laptop.'], answer: 1 },
    { type: 'tiles', words: ['This game', 'is', 'as', 'fun', 'as', 'football!'], extra: ['funnier'] },
    { type: 'mc', q: 'A bus ticket costs 20 TL. A metro ticket costs 20 TL, too. Which sentence is true?', options: ["A bus ticket isn't as expensive as a metro ticket.", 'A bus ticket is as expensive as a metro ticket.', 'A bus ticket is as expensiver as a metro ticket.'], answer: 1 },
    { type: 'tiles', words: ['Our school', "isn't", 'as', 'old', 'as', 'Anıtkabir.'], extra: ['older'] },
    { type: 'mc', q: 'We have breakfast at 8:00 and lunch at 12:30. Which sentence is true?', options: ["Breakfast isn't as early as lunch.", "Lunch isn't as early as breakfast.", 'Lunch is as early as breakfast.'], answer: 1 },
    { type: 'tiles', words: ['Are', 'you', 'as', 'hungry', 'as', 'me?'], extra: ['is'] },
    { type: 'mc', q: 'Istanbul has 16 million people. Bolu is a small, quiet city. Which sentence is true?', options: ["Bolu isn't as crowded as Istanbul.", "Istanbul isn't as crowded as Bolu.", 'Bolu is as crowded as Istanbul.'], answer: 0 },
    { type: 'tiles', words: ['My brother', 'is', 'as', 'funny', 'as', 'a clown!'], extra: ['funnier'] },
    { type: 'mc', q: 'The red T-shirt costs 150 TL. The blue T-shirt costs 150 TL, too. Which sentence is true?', options: ["The red T-shirt isn't as cheap as the blue one.", 'The red T-shirt is as cheap as the blue one.', 'The red T-shirt is as cheaper as the blue one.'], answer: 1 },
    { type: 'tiles', words: ['Science', 'is', 'as', 'interesting', 'as', 'History.'], extra: ['more'] },
  ],
  hard: [
    { type: 'fix', words: ['Ali', 'is', 'as', 'taller', 'as', 'Can.'], wrong: 3, fix: 'tall' },
    { type: 'fix', words: ['My', 'bag', "isn't", 'as', 'heavy', 'than', 'your', 'bag.'], wrong: 5, fix: 'as' },
    { type: 'fix', words: ['Ankara', "aren't", 'as', 'big', 'as', 'Istanbul.'], wrong: 1, fix: "isn't" },
    { type: 'mc', q: '"Ankara is smaller than Istanbul." means…', options: ["Istanbul isn't as big as Ankara.", "Ankara isn't as big as Istanbul.", 'Ankara is as big as Istanbul.'], answer: 1 },
    { type: 'mc', q: '"A bike is slower than a car." means…', options: ["A bike isn't as fast as a car.", "A car isn't as fast as a bike.", 'A bike is as fast as a car.'], answer: 0 },
    { type: 'tiles', words: ['Winter', "isn't", 'as', 'hot', 'as', 'summer.'], extra: ['hotter', 'than'] },
    { type: 'fix', words: ['My', 'phone', 'is', 'as', 'more', 'expensive', 'as', 'your', 'phone.'], wrong: 4, fix: '(delete it)' },
    { type: 'mc', q: '"Elif is older than Zeynep." means…', options: ["Elif isn't as old as Zeynep.", 'Zeynep is as old as Elif.', "Zeynep isn't as old as Elif."], answer: 2 },
    { type: 'fix', words: ['These', 'shoes', "isn't", 'as', 'comfortable', 'as', 'my', 'slippers.'], wrong: 2, fix: "aren't" },
    { type: 'tiles', words: ['Is', 'Ankara', 'as', 'crowded', 'as', 'Istanbul?'], extra: ['than', 'more'] },
    { type: 'mc', q: '"Tea is hotter than milk." means…', options: ["Milk isn't as hot as tea.", "Tea isn't as hot as milk.", 'Milk is as hot as tea.'], answer: 0 },
    { type: 'fix', words: ['My', 'sister', 'is', 'as', 'tall', 'like', 'my', 'mother.'], wrong: 5, fix: 'as' },
    { type: 'mc', q: 'Which sentence is correct?', options: ['Is your bag as heavier as mine?', 'Is your bag as heavy than mine?', 'Is your bag as heavy as mine?'], answer: 2 },
    { type: 'tiles', words: ['Burgers', "aren't", 'as', 'healthy', 'as', 'salad.'], extra: ["isn't", 'healthier'] },
    { type: 'fix', words: ['Burgers', "isn't", 'as', 'healthy', 'as', 'salad.'], wrong: 1, fix: "aren't" },
    { type: 'mc', q: 'Ali weighs 40 kg. Can weighs 45 kg. Which sentence is true?', options: ["Can isn't as heavy as Ali.", 'Ali is as heavy as Can.', "Ali isn't as heavy as Can."], answer: 2 },
    { type: 'mc', q: '"The test was easier than the homework." means…', options: ["The homework wasn't as easy as the test.", "The test wasn't as easy as the homework.", 'The homework was as easy as the test.'], answer: 0 },
  ],
};

// Little taunts the robots shout while racing (all with as … as where possible).
export const TAUNTS = {
  overtake: ['Bye bye!', 'See you later!', "You aren't as fast as us!", 'Catch us if you can!', 'Zoom zoom!'],
  overtaken: ['Hey!', 'No way!', 'Come back!', 'Not fair!'],
  happy: ['Yes!', 'Woo-hoo!', 'We are as fast as lightning!', 'Too easy!'],
  sad: ['Oh no!', 'Noooo!', 'Next time!', 'Hmm…'],
  attack: ["You aren't as fast as us!", 'Take that!', 'Ha ha ha!', 'Surprise!'],
};
