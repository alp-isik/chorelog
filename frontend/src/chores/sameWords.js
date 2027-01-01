// Words that mean the same in the search of chores. Each line is one meaning. Only for what people type
// and the ready-made chores say in another word.

export const SAME_WORDS = [
  ['vacuum', 'hoover'],
  ['trash', 'garbage', 'rubbish', 'bin', 'waste'],
  ['bill', 'pay', 'invoice'],
  ['laundry', 'washing', 'clothes'],
  ['shopping', 'grocery', 'groceries', 'buy'],
  ['empty', 'unload'],
  ['dinner', 'cook'],
  ['toilet', 'loo'],
  ['sheet', 'bedding', 'linen'],
  ['fix', 'repair', 'mend'],
  ['lawn', 'grass'],
  ['mail', 'post'],
]

// They say nothing about which chore: "take out the trash" is "take trash".
export const SMALL_WORDS = new Set(
  'a an and at do for from in it my of off on our out some the to up with your'.split(' '),
)
