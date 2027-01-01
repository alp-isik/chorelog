# Devlog

ChoreLog is an app for the chores of a household: log a chore with one tap, and see who did what. This is the road from an API with no pages to the app of now.

## The API first (July to December 2)

ChoreLog is a rebuild of an older PHP chore app from our household. It began as an API only: accounts, households, chores and logs. An early version stopped you from logging the same chore twice in a short time. That went away again, because the app trusts people: a dog eats twice a day.

## An app in one day (December 8 to 10)

The first frontend came in one day: log in, start or join a household, log chores and see the points. A household has one owner, admins and members, so a kid who is a member can't take over. A home shares one internet address, and that was a trap. A limit on wrong passwords per address would let one kid who guesses codes lock everyone out. So the limit counts per person.

![The first look: a plain list of chores with a blue Log button on each row](images/2026-12-10-first-look.webp)

## Paint, color and one Chores page (December 16 to 19)

The pages got small painted pictures, such as a cat that stretches by day and sleeps at night. Two rounds of drawings in code came first, and missed the softness of a watercolor. Each person picks a color, and the points, bars and logs have it at once.

The separate page to manage chores went away: admins now set them up in the list where everyone logs them. A Stats page showed who did what, day by day.

![The Chores page with its cat, a pinned note with the points, and a color for each person](images/2026-12-19-painted-look.webp)

## Fewer taps (December 22)

A test went through the app as somebody new would: start a home, join it, and log three things late at night. Twenty buttons that all said "Log" made the page loud, so a round check took their place. To fix a wrong log an hour later took 4 taps, and now 2.

Dinner was the hardest list. After 8 dishes it was too long, so it now shows kinds first, such as Pasta and Pizza, with the dishes one tap deeper. Points became a race with a podium, streaks and prizes.

## Sure what is logged (December 23)

With a slow server, a second tap could make a second log, and a reload could lose the first one without a word. Now a log is kept on the phone before it goes out. Each one has an id of its own, so a second try never counts twice. The app says "Not logged" only when no answer can come any more. Choices that hid behind a small button became a row that swipes sideways, because nobody saw what there was to pick.

![The look of that week, warm by day and purple by night: Chores, one month on Stats, and a person that is open on People](images/2026-12-23-easier-pages.webp)

## Easier to walk in (December 29)

The first page had too much on it. Now it is a name, one line and a form, and the two other ways in stand under it. Someone who only looks around can keep the household they tried: an account takes it over, and the invented people go. A test went through every door of the app as somebody new would, and wrote down each "huh?". Most were small: an invite that said nothing, a mistake shown one at a time, no way out in sight. On a computer the app then stood in the frame of a phone, as it was made for one.

![The first page on a computer that day, in the frame of a phone](images/2026-12-29-first-page.webp)

## Rooms and floors (December 29)

"Vacuum" was one chore, but a home has seven rooms. Who cleaned one bathroom of two got the same points as who cleaned both. So a household can now say which rooms it has, and on which floor.

One tap is still the whole home, and in "Your usual" the rooms that you did the last time. The three dots pick a floor or some rooms, and a chore asks "Which bathroom?" only when there are two. Points are for one room, so room by room gives exactly the same as all at once. A home that sets up no rooms sees nothing of it. Then the list of chores went by room too. A tap on "Upstairs" and "Bathroom" shows what is done there, who did it last, and one tap logs only that room. Nobody makes a category any more: a new chore asks "Where is it done?".

## Days off, and a chart (December 30)

A holiday broke a streak, and a week away looked like a week of doing nothing. Now everyone marks their own days off, also afterwards. Nobody has to say why. The streak waits, and nobody gets points for them.

Stats, now called History, was a long list of logs. Now a chart stands over it, with a row for each person and thin lines for a week, a month, a year or all time. A day off has a dot in place of a line, so rest does not look like nothing.

## A page for a computer, in gray (December 31)

In the frame of a phone, most of a large screen stayed empty. So a computer now has a page of its own: the menu and the rooms at the side, the chores in cards, and two notes at the right. One has the points, and on the other, one click logs tonight's dinner. A phone keeps its own page.

The warm cream was too bright on a large screen. The day is now a stone gray board, and the night a slate one. The color is in the rooms, the people and the pictures. What comes next is in the [plan](../PLAN.md).

![Chores on a computer: the menu and the rooms at the side, the chores in cards with a band of color, and the notes with the points and tonight's dinner](images/2026-12-31-computer-page.webp)
